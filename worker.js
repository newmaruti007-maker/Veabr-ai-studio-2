
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Gemini API
    if (url.pathname === "/api/generate") {
      if (request.method !== "POST") {
        return Response.json(
          { error: "Only POST requests are allowed" },
          { status: 405 }
        );
      }

      try {
        // Read API key from Cloudflare Secret
        const apiKey = String(env.GEMINI_API_KEY || "")
          .replace(/[\s\r\n]+/g, "")
          .replace(/^["']|["']$/g, "");

        if (!apiKey) {
          return Response.json(
            { error: "GEMINI_API_KEY secret is missing" },
            { status: 500 }
          );
        }

        const body = await request.json();
        const prompt = String(body.prompt || "").trim();

        if (!prompt) {
          return Response.json(
            { error: "Prompt is required" },
            { status: 400 }
          );
        }

        // Gemini API URL
        const apiUrl = new URL(
          "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"
        );

        apiUrl.searchParams.set("key", apiKey);

        const response = await fetch(apiUrl.toString(), {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            contents: [
              {
                parts: [{ text: prompt }]
              }
            ],
            generationConfig: {
              temperature: 0.8,
              maxOutputTokens: 2048
            }
          })
        });

        const result = await response.json();

        return Response.json(result, {
          status: response.status
        });

      } catch (error) {
        return Response.json(
          { error: error.message || "Server error" },
          { status: 500 }
        );
      }
    }

    // Website files
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("ASSETS binding missing", {
      status: 500
    });
  }
};
