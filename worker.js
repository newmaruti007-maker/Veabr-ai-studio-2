export default {
  async fetch(request, env) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    };

    const json = (data, status = 200) =>
      new Response(JSON.stringify(data), {
        status,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json"
        }
      });

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders
      });
    }

    const url = new URL(request.url);

    if (url.pathname === "/" && request.method === "GET") {
      return json({
        status: "VABRA AI STUDIO Worker is running",
        version: "2.0"
      });
    }

    if (url.pathname !== "/api/generate") {
      return json({ error: "Route not found" }, 404);
    }

    if (request.method !== "POST") {
      return json({ error: "POST method required" }, 405);
    }

    if (!env.GEMINI_API_KEY) {
      return json({
        error: "GEMINI_API_KEY secret missing. Cloudflare Settings તપાસો."
      }, 500);
    }

    try {
      const body = await request.json();

      let contents = body.contents;

      if (!contents && body.prompt) {
        contents = [
          {
            parts: [{ text: body.prompt }]
          }
        ];
      }

      if (!contents) {
        return json({
          error: "Prompt અથવા contents મોકલો."
        }, 400);
      }

      const response = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" +
          encodeURIComponent(env.GEMINI_API_KEY),
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            contents,
            generationConfig: body.generationConfig || {
              temperature: 0.8,
              maxOutputTokens: 2048
            }
          })
        }
      );

      const result = await response.json();

      if (!response.ok) {
        return json({
          error: result.error?.message || "Gemini API error",
          details: result
        }, response.status);
      }

      return json(result);

    } catch (error) {
      return json({
        error: error.message || "Worker error"
      }, 500);
    }
  }
};
