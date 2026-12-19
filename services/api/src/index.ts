export interface Env {
  ENVIRONMENT?: string;
}

const HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Access-Control-Allow-Origin": "https://gregory-bot-dot.github.io",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: HEADERS });
    }

    if (request.method === "GET" && url.pathname === "/health") {
      return new Response(
        JSON.stringify({
          status: "success",
          service: "STORYLAB API",
          version: "v1",
          environment: env.ENVIRONMENT ?? "development",
        }),
        { status: 200, headers: HEADERS }
      );
    }

    return new Response(
      JSON.stringify({
        status: "error",
        code: "NOT_FOUND",
        message: "Route introuvable",
      }),
      { status: 404, headers: HEADERS }
    );
  },
};