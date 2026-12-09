const BACKEND_WEBHOOK_URL = "https://api.cuypay.com/v1/webhooks/mono";

const worker = {
  async fetch(request, env) {
    const url = new URL(request.url);
    const normalizedPath = url.pathname.replace(/\/+$/, "").toLowerCase();

    if (normalizedPath === "/webhook" || normalizedPath === "/v1/webhooks/mono") {
      if (request.method === "GET") {
        return new Response(JSON.stringify({ ok: true, endpoint: "neo-mono-webhook" }), {
          status: 200,
          headers: { "content-type": "application/json; charset=utf-8" },
        });
      }

      const forwardHeaders = new Headers();
      const ct = request.headers.get("content-type");
      if (ct) forwardHeaders.set("content-type", ct);
      const monoSig = request.headers.get("mono-signature");
      if (monoSig) forwardHeaders.set("mono-signature", monoSig);
      const xMonoSig = request.headers.get("x-mono-signature");
      if (xMonoSig) forwardHeaders.set("x-mono-signature", xMonoSig);

      const rawBody = await request.arrayBuffer();
      return fetch(BACKEND_WEBHOOK_URL, {
        method: request.method,
        headers: forwardHeaders,
        body: rawBody,
      });
    }

    return env.ASSETS.fetch(request);
  },
};

export default worker;
