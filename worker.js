
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/generate") {
      if (request.method !== "POST") {
        return Response.json(
          { error: "Only POST requests are allowed" },
          { status: 405 }
        );
      }

      try {
        const apiKey = String(env.GEMINI_API_KEY || "").trim();

        if (!apiKey) {
          return Response.json(
            { error: "GEMINI_API_KEY Secret missing" },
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

        const apiUrl =
          "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";

        const response = await fetch(apiUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey
          },
          body: JSON.stringify({
            contents: [{
              parts: [{ text: prompt }]
            }],
            generationConfig: {
              temperature: 0.8,
              maxOutputTokens: 2048
            }
          })
        });

        const result = await response.json();

        if (!response.ok) {
          return Response.json(
            {
              error: result?.error?.message || "Gemini API error"
            },
            { status: response.status }
          );
        }

        const text = result?.candidates?.[0]?.content?.parts
          ?.map(part => part.text || "")
          .join("");

        if (!text) {
          return Response.json(
            { error: "Gemini returned an empty response" },
            { status: 502 }
          );
        }

        return Response.json({ text });

      } catch (error) {
        return Response.json(
          { error: String(error.message || error) },
          { status: 500 }
        );
      }
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("ASSETS binding missing", {
      status: 500
    });
  }
};
