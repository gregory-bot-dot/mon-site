
const FIREBASE_PROJECT_ID = "storylab-1b37e";
const FIREBASE_ISSUER = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
const FIREBASE_JWKS_URL =
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";

type FirebaseClaims = {
  aud: string;
  iss: string;
  sub: string;
  exp: number;
  iat: number;
  auth_time: number;
  user_id?: string;
  email?: string;
  email_verified?: boolean;
};

function decodeBase64Url(value: string): Uint8Array {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

function decodeJsonPart<T>(value: string): T {
  return JSON.parse(
    new TextDecoder().decode(decodeBase64Url(value))
  ) as T;
}

export async function verifyFirebaseIdToken(
  authorization: string | null
): Promise<FirebaseClaims> {
  if (!authorization?.startsWith("Bearer ")) {
    throw new Error("Authentification requise");
  }

  const token = authorization.slice(7).trim();
  const parts = token.split(".");

  if (!token || parts.length !== 3) {
    throw new Error("Jeton Firebase invalide");
  }

  const header = decodeJsonPart<{ alg?: string; kid?: string }>(parts[0]);
  const claims = decodeJsonPart<FirebaseClaims>(parts[1]);

  if (header.alg !== "RS256" || !header.kid) {
    throw new Error("En-tête du jeton invalide");
  }

  const now = Math.floor(Date.now() / 1000);

  if (
    claims.aud !== FIREBASE_PROJECT_ID ||
    claims.iss !== FIREBASE_ISSUER ||
    typeof claims.sub !== "string" ||
    claims.sub.length === 0 ||
    claims.sub.length > 128 ||
    !Number.isFinite(claims.exp) ||
    !Number.isFinite(claims.iat) ||
    !Number.isFinite(claims.auth_time) ||
    claims.exp <= now ||
    claims.iat > now + 300 ||
    claims.auth_time > now + 300
  ) {
    throw new Error("Identité Firebase invalide ou jeton expiré");
  }

  const response = await fetch(FIREBASE_JWKS_URL);

  if (!response.ok) {
    throw new Error("Vérification Firebase indisponible");
  }

  const jwks = await response.json() as {
    keys?: Array<JsonWebKey & {
      kid?: string;
      alg?: string;
      use?: string;
    }>;
  };

  const jwk = jwks.keys?.find(
    key =>
      key.kid === header.kid &&
      key.alg === "RS256" &&
      key.use === "sig"
  );

  if (!jwk) {
    throw new Error("Certificat Firebase introuvable");
  }

  const publicKey = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"]
  );

  const valid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    publicKey,
    decodeBase64Url(parts[2]),
    new TextEncoder().encode(`${parts[0]}.${parts[1]}`)
  );

  if (!valid) {
    throw new Error("Signature Firebase invalide");
  }

  return claims;
}
