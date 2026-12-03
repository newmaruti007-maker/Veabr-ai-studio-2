export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // HUGGING FACE IMAGE GENERATION
    if (url.pathname === "/api/image") {
      if (request.method !== "POST") {
        return Response.json(
          { error: "Only POST requests are allowed" },
          { status: 405 }
        );
      }

      try {
        const token = String(env.HF_TOKEN || "").trim();

        if (!token) {
          return Response.json(
            { error: "HF_TOKEN missing" },
            { status: 500 }
          );
        }

        const body = await request.json();
        const prompt = String(body.prompt || "").trim();

        if (!prompt) {
          return Response.json(
            { error: "Prompt required" },
            { status: 400 }
          );
        }

        const response = await fetch(
          "https://router.huggingface.co/fal-ai/black-forest-labs/FLUX.1-dev",
          {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${token}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              inputs: prompt
            })
          }
        );

        if (!response.ok) {
          const errorText = await response.text();

          return Response.json(
            { error: errorText || "Hugging Face image error" },
            { status: response.status }
          );
        }

        return new Response(response.body, {
          headers: {
            "Content-Type": response.headers.get("Content-Type") || "image/jpeg",
            "Cache-Control": "no-store"
          }
        });

      } catch (error) {
        return Response.json(
          { error: String(error.message || error) },
          { status: 500 }
        );
      }
    }

    // GEMINI TEXT GENERATION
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

    // WEBSITE ASSETS
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("ASSETS binding missing", {
      status: 500
    });
  }
};
