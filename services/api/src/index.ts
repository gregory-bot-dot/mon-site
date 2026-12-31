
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
  "Access-Control-Expose-Headers": "Retry-After, X-Storylab-Agnes-Attempts, X-Storylab-Agnes-Statuses, X-Storylab-Agnes-Kind, X-Storylab-Agnes-Ray",
};

// Diagnostic metadata only: never record keys, account IDs, prompts or image data.
function agnesFailureKind(status: number, raw: string): string {
  if (status >= 200 && status < 300) return "upstream_ok";
  if (/\b1015\b/.test(raw) && (status === 429 || /cloudflare|error code|rate.limit/i.test(raw))) return "cloudflare_1015";
  let detail = "";
  try {
    const data = JSON.parse(raw);
    detail = [data.code, data.error?.code, data.error?.message, data.message].filter(v => typeof v === "string").join(" ");
  } catch { /* HTML errors are not proof of an Agnes quota. */ }
  if (/insufficient[_ ](?:quota|credits?|balance)|(?:quota|credits?)[_ ](?:exceeded|exhausted|depleted)|quota (?:épuisé|dépassé)/i.test(detail)) return "agnes_quota_reported";
  if (status === 429) return "upstream_rate_limit";
  return "upstream_error";
}

function agnesDiagnosticHeaders(operation: string, attempts: number, statuses: number[], kind: string, started: number, ray = ""): Headers {
  const headers = new Headers(HEADERS);
  headers.set("X-Storylab-Agnes-Attempts", String(attempts));
  headers.set("X-Storylab-Agnes-Statuses", statuses.join(","));
  headers.set("X-Storylab-Agnes-Kind", kind);
  if (/^[a-f0-9]{8,32}-[A-Z]{3}$/i.test(ray)) headers.set("X-Storylab-Agnes-Ray", ray);
  console.info("agnes_diagnostic", JSON.stringify({operation, attempts, statuses, kind, elapsedMs: Date.now() - started}));
  return headers;
}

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
          agnesDiagnostics: "v1",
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
      const started = Date.now();
      const operation = url.pathname === "/agnes/images/generations" ? "image" : url.pathname === "/agnes/chat/completions" ? "analysis" : "other";
      let attempts = 0;
      const statuses: number[] = [];
      const diagnostics = (kind: string, ray = "") => agnesDiagnosticHeaders(operation, attempts, statuses, kind, started, ray);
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
            { status: 404, headers: diagnostics("proxy_error") }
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
            { status: 404, headers: diagnostics("proxy_error") }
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
          attempts++;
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

          statuses.push(upstream.status);
          const raw = await upstream.text();
          const kind = agnesFailureKind(upstream.status, raw);
          const ray = upstream.headers.get("CF-Ray") || "";

          // ARRÊT IMMÉDIAT EN CAS DE LIMITE 429
          if (upstream.status === 429 || kind === "cloudflare_1015") {
            const headers = diagnostics(kind, ray);
            const retryAfter = upstream.headers.get("Retry-After");

            if (retryAfter) {
              headers.set("Retry-After", retryAfter);
            }

            return new Response(
              JSON.stringify({
                status: "error",
                code: "RATE_LIMITED",
                message: kind === "cloudflare_1015" ? "Limitation Cloudflare 1015 chez Agnes." : kind === "agnes_quota_reported" ? "Quota signalé par Agnes." : "Limite de requêtes renvoyée par Agnes (origine exacte inconnue).",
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
              headers: diagnostics(kind, ray),
            });
          }

          if (upstream.status < 500) {
            return new Response(raw, {
              status: upstream.status,
              headers: diagnostics(kind, ray),
            });
          }
        }

        return Response.json(
          {
            status: "error",
            message: "Les clés Agnes n'ont pas permis de générer l'image.",
          },
          { status: 503, headers: diagnostics("upstream_error") }
        );

      } catch {
        return Response.json(
          {
            status: "error",
            message: "Appel Agnes impossible",
          },
          { status: 500, headers: diagnostics("proxy_error") }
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
