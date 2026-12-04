export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // =================================
    // HUGGING FACE - REAL IMAGE GENERATION
    // =================================
    if (url.pathname === "/api/image" && request.method === "POST") {
      try {
        if (!env.HF_TOKEN) {
          return Response.json(
            { error: "HF_TOKEN secret missing" },
            { status: 500 }
          );
        }

        const body = await request.json();
        const prompt = String(body.prompt || "").trim();

        if (!prompt) {
          return Response.json(
            { error: "Image prompt is required" },
            { status: 400 }
          );
        }

        const response = await fetch(
          "https://router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-schnell",
          {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${env.HF_TOKEN}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              inputs: prompt
            })
          }
        );

        if (!response.ok) {
          const error = await response.text();

          return Response.json(
            {
              error: error || "Hugging Face Image API error",
              status: response.status
            },
            { status: response.status }
          );
        }

        const image = await response.arrayBuffer();

        return new Response(image, {
          headers: {
            "Content-Type": response.headers.get("Content-Type") || "image/jpeg",
            "Cache-Control": "no-store"
          }
        });

      } catch (error) {
        return Response.json(
          { error: error.message || "Image generation failed" },
          { status: 500 }
        );
      }
    }

    // =================================
    // GEMINI - TEXT GENERATION
    // =================================
    if (url.pathname === "/api/generate" && request.method === "POST") {
      try {
        if (!env.GEMINI_API_KEY) {
          return Response.json(
            { error: "GEMINI_API_KEY secret missing" },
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

        const response = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": env.GEMINI_API_KEY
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
          }
        );

        const result = await response.json();

        if (!response.ok) {
          return Response.json(
            {
              error: result.error?.message || "Gemini API error",
              status: response.status
            },
            { status: response.status }
          );
        }

        const answer =
  result.candidates?.[0]?.content?.parts
    ?.map(part => part.text || '')
    .join('') || '';

if (!answer) {
  return Response.json(
    { error: "AI તરફથી ખાલી જવાબ મળ્યો." },
    { status: 502 }
  );
}

return Response.json({ text: answer });

      } catch (error) {
        return Response.json(
          { error: error.message || "Server error" },
          { status: 500 }
        );
      }
    }

    // =================================
    // WEBSITE ASSETS
    // =================================
    if (!env.ASSETS) {
      return new Response("ASSETS binding missing", {
        status: 500
      });
    }

    return env.ASSETS.fetch(request);
  }
};
