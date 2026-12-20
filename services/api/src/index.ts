
import { verifyFirebaseIdToken } from "./firebase-auth";
import { encryptApiKey, decryptApiKey } from "./crypto";

export interface Env {
  ENVIRONMENT?: string;
  DB: D1Database;
  STORYLAB_ENCRYPTION_KEY: string;
}

const HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Access-Control-Allow-Origin": "https://gregory-bot-dot.github.io",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

async function getOrCreateUserId(
  db: D1Database,
  firebaseUid: string
): Promise<string> {
  const existing = await db
    .prepare("SELECT id FROM users WHERE firebase_uid = ?")
    .bind(firebaseUid)
    .first<{ id: string }>();

  if (existing) return existing.id;

  const id = crypto.randomUUID();

  await db
    .prepare(
      "INSERT OR IGNORE INTO users (id, firebase_uid) VALUES (?, ?)"
    )
    .bind(id, firebaseUid)
    .run();

  const user = await db
    .prepare("SELECT id FROM users WHERE firebase_uid = ?")
    .bind(firebaseUid)
    .first<{ id: string }>();

  if (!user) {
    throw new Error("Impossible de créer le profil utilisateur.");
  }

  return user.id;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: HEADERS });
    }

    if (request.method === "GET" && url.pathname === "/health") {
      return Response.json(
        {
          status: "success",
          service: "STORYLAB API",
          version: "v1",
          environment: env.ENVIRONMENT ?? "development",
        },
        { headers: HEADERS }
      );
    }

    if (request.method === "GET" && url.pathname === "/db-health") {
      try {
        await verifyFirebaseIdToken(
          request.headers.get("Authorization")
        );

        const result = await env.DB.prepare(
          "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name"
        ).all();

        return Response.json(
          {
            status: "success",
            database: "connected",
            tables: result.results.map((row) => row.name),
          },
          { headers: HEADERS }
        );
      } catch (error) {
        const unavailable =
          error instanceof Error &&
          error.message === "Vérification Firebase indisponible";

        return Response.json(
          {
            status: "error",
            authenticated: false,
            message: unavailable
              ? "Service de vérification temporairement indisponible"
              : "Authentification invalide ou expirée",
          },
          {
            status: unavailable ? 503 : 401,
            headers: HEADERS,
          }
        );
      }
    }

    if (request.method === "GET" && url.pathname === "/auth-check") {
      try {
        await verifyFirebaseIdToken(
          request.headers.get("Authorization")
        );

        return Response.json(
          { status: "success", authenticated: true },
          { headers: HEADERS }
        );
      } catch (error) {
        const unavailable =
          error instanceof Error &&
          error.message === "Vérification Firebase indisponible";

        return Response.json(
          {
            status: "error",
            authenticated: false,
            message: unavailable
              ? "Service de vérification temporairement indisponible"
              : "Authentification invalide ou expirée",
          },
          {
            status: unavailable ? 503 : 401,
            headers: HEADERS,
          }
        );
      }
    }

    if (request.method === "POST" && url.pathname === "/user-profile") {
      try {
        const claims = await verifyFirebaseIdToken(
          request.headers.get("Authorization")
        );

        const userId = await getOrCreateUserId(env.DB, claims.sub);

        return Response.json(
          { status: "success", profile: "ready", userId },
          { headers: HEADERS }
        );
      } catch {
        return Response.json(
          {
            status: "error",
            message: "Authentification ou profil invalide",
          },
          { status: 401, headers: HEADERS }
        );
      }
    }

    if (request.method === "POST" && url.pathname === "/providers") {
      try {
        const claims = await verifyFirebaseIdToken(
          request.headers.get("Authorization")
        );

        const userId = await getOrCreateUserId(env.DB, claims.sub);

        const body = await request.json() as {
          provider?: string;
          apiKey?: string | string[];
        };

        const allowed = ["agnes", "magic-hour", "puppetry"];

        if (!body.provider || !allowed.includes(body.provider)) {
          return Response.json(
            { status: "error", message: "Données invalides" },
            { status: 400, headers: HEADERS }
          );
        }

        const apiKeys = (
          Array.isArray(body.apiKey) ? body.apiKey : [body.apiKey]
        )
          .filter((key): key is string => typeof key === "string")
          .map((key) => key.trim());

        if (
          apiKeys.length === 0 ||
          apiKeys.length > 20 ||
          apiKeys.some((key) => !key || key.length > 100000)
        ) {
          return Response.json(
            { status: "error", message: "Clés API invalides" },
            { status: 400, headers: HEADERS }
          );
        }

        const encrypted = await encryptApiKey(
          JSON.stringify(apiKeys),
          env.STORYLAB_ENCRYPTION_KEY
        );

        await env.DB.prepare(`
          INSERT INTO provider_connections
          (id, user_id, provider, encrypted_api_key, encryption_iv, status)
          VALUES (?, ?, ?, ?, ?, 'pending')
          ON CONFLICT(user_id, provider) DO UPDATE SET
            encrypted_api_key = excluded.encrypted_api_key,
            encryption_iv = excluded.encryption_iv,
            status = 'pending',
            updated_at = CURRENT_TIMESTAMP
        `).bind(
          crypto.randomUUID(),
          userId,
          body.provider,
          encrypted.encryptedApiKey,
          encrypted.encryptionIv
        ).run();

        return Response.json(
          {
            status: "success",
            provider: body.provider,
            encrypted: true,
            keyCount: apiKeys.length,
          },
          { headers: HEADERS }
        );
      } catch {
        return Response.json(
          {
            status: "error",
            message: "Enregistrement sécurisé impossible",
          },
          { status: 500, headers: HEADERS }
        );
      }
    }

    if (request.method === "GET" && url.pathname === "/providers") {
      try {
        const claims = await verifyFirebaseIdToken(
          request.headers.get("Authorization")
        );

        const userId = await getOrCreateUserId(env.DB, claims.sub);

        const result = await env.DB.prepare(`
          SELECT provider, status, is_active, priority, created_at, updated_at
          FROM provider_connections
          WHERE user_id = ?
          ORDER BY priority ASC
        `).bind(userId).all();

        return Response.json(
          {
            status: "success",
            providers: result.results,
          },
          { headers: HEADERS }
        );
      } catch {
        return Response.json(
          {
            status: "error",
            message: "Consultation des fournisseurs impossible",
          },
          { status: 500, headers: HEADERS }
        );
      }
    }

    // PROXY AGNES
    if (
      request.method === "POST" &&
      url.pathname.startsWith("/agnes/")
    ) {
      try {
        const claims = await verifyFirebaseIdToken(
          request.headers.get("Authorization")
        );

        const userId = await getOrCreateUserId(env.DB, claims.sub);

        const path = url.pathname.replace("/agnes", "");

        if (
          path !== "/chat/completions" &&
          path !== "/images/generations"
        ) {
          return Response.json(
            {
              status: "error",
              message: "Route Agnes non autorisée",
            },
            { status: 404, headers: HEADERS }
          );
        }

        const connection = await env.DB.prepare(`
          SELECT encrypted_api_key, encryption_iv
          FROM provider_connections
          WHERE user_id = ? AND provider = 'agnes'
        `).bind(userId).first<{
          encrypted_api_key: string;
          encryption_iv: string;
        }>();

        if (!connection) {
          return Response.json(
            {
              status: "error",
              message: "Clés Agnes introuvables",
            },
            { status: 404, headers: HEADERS }
          );
        }

        const decrypted = await decryptApiKey(
          connection.encrypted_api_key,
          connection.encryption_iv,
          env.STORYLAB_ENCRYPTION_KEY
        );

        const keys = JSON.parse(decrypted) as string[];

        if (
          !Array.isArray(keys) ||
          keys.length === 0 ||
          keys.length > 20 ||
          keys.some((key) => typeof key !== "string" || !key)
        ) {
          throw new Error("Clés Agnes invalides");
        }

        const payload = await request.json();

        for (const apiKey of keys) {
          const upstream = await fetch(
            `https://apihub.agnes-ai.com/v1${path}`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "Accept": "application/json",
                Authorization: `Bearer ${apiKey}`,
              },
              body: JSON.stringify(payload),
            }
          );

          const raw = await upstream.text();

          // ARRÊT IMMÉDIAT EN CAS DE LIMITE 429
          if (upstream.status === 429) {
            const headers = new Headers(HEADERS);
            const retryAfter = upstream.headers.get("Retry-After");

            if (retryAfter) {
              headers.set("Retry-After", retryAfter);
            }

            return new Response(
              JSON.stringify({
                status: "error",
                code: "RATE_LIMITED",
                message: "Limite temporaire Agnes / Cloudflare.",
                retryAfter: retryAfter || "30",
                details: raw.slice(0, 1000),
              }),
              {
                status: 429,
                headers,
              }
            );
          }

          if (upstream.ok) {
            return new Response(raw, {
              status: upstream.status,
              headers: HEADERS,
            });
          }

          if (upstream.status < 500) {
            return new Response(raw, {
              status: upstream.status,
              headers: HEADERS,
            });
          }
        }

        return Response.json(
          {
            status: "error",
            message: "Les clés Agnes n'ont pas permis de générer l'image.",
          },
          { status: 503, headers: HEADERS }
        );

      } catch {
        return Response.json(
          {
            status: "error",
            message: "Appel Agnes impossible",
          },
          { status: 500, headers: HEADERS }
        );
      }
    }

    return Response.json(
      {
        status: "error",
        code: "NOT_FOUND",
        message: "Route introuvable",
      },
      { status: 404, headers: HEADERS }
    );
  },
};
