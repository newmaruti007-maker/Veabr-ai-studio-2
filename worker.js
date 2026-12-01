
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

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
          "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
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

return Response.json(result);
      } catch (error) {
        return Response.json(
          { error: error.message || "Server error" },
          { status: 500 }
        );
      }
    }

    if (!env.ASSETS) {
      return new Response("ASSETS binding missing", {
        status: 500
      });
    }

    return env.ASSETS.fetch(request);
  }
};
  async fetch(request, env) {
    const url = new URL(request.url);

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
          "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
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

return Response.json(result);
      } catch (error) {
        return Response.json(
          { error: error.message || "Server error" },
          { status: 500 }
        );
      }
    }

    if (!env.ASSETS) {
      return new Response("ASSETS binding missing", {
        status: 500
      });
    }

    return env.ASSETS.fetch(request);
  }
};

