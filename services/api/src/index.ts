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

  if (!user) throw new Error("Impossible de créer le profil utilisateur.");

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
      { status: "error", message: "Authentification ou profil invalide" },
      { status: 401, headers: HEADERS }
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