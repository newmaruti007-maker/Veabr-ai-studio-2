
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // AGNES TEXT GENERATION
    if (url.pathname === "/api/generate" && request.method === "POST") {
      try {
        if (!env.AGNES_API_KEY) {
          return Response.json(
            { error: "AGNES_API_KEY secret missing" },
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
          "https://apihub.agnes-ai.com/v1/chat/completions",
          {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${env.AGNES_API_KEY}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              model: "agnes-2.5-flash",
              messages: [
                { role: "user", content: prompt }
              ],
              temperature: 0.8,
              max_tokens: 2048
            })
          }
        );

        const result = await response.json();

        if (!response.ok) {
          return Response.json(
            {
              error: result.error?.message || "Agnes text API error",
              status: response.status
            },
            { status: response.status }
          );
        }

        const answer =
          result.choices?.[0]?.message?.content || "";

        if (!answer) {
          return Response.json(
            { error: "Agnes returned an empty response" },
            { status: 502 }
          );
        }

        return Response.json({ text: answer });

      } catch (error) {
        return Response.json(
          { error: error.message || "Text generation failed" },
          { status: 500 }
        );
      }
    }

    // AGNES IMAGE GENERATION
    if (url.pathname === "/api/image" && request.method === "POST") {
      try {
        if (!env.AGNES_API_KEY) {
          return Response.json(
            { error: "AGNES_API_KEY secret missing" },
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
          "https://apihub.agnes-ai.com/v1/images/generations",
          {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${env.AGNES_API_KEY}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              model: "agnes-image-2.5-flash",
              prompt: prompt,
              n: 1,
              size: "1024x1024"
            })
          }
        );

        const result = await response.json();

        if (!response.ok) {
          return Response.json(
            {
              error: result.error?.message ||
                result.message || "Agnes image API error",
              status: response.status
            },
            { status: response.status }
          );
        }

        const item = result.data?.[0];

        if (item?.url) {
          const imageResponse = await fetch(item.url);

          if (!imageResponse.ok) {
            return Response.json(
              { error: "Could not download generated image" },
              { status: 502 }
            );
          }

          return new Response(imageResponse.body, {
            headers: {
              "Content-Type":
                imageResponse.headers.get("Content-Type") ||
                "image/png",
              "Cache-Control": "no-store"
            }
          });
        }

        if (item?.b64_json) {
          const binary = Uint8Array.from(
            atob(item.b64_json),
            c => c.charCodeAt(0)
          );

          return new Response(binary, {
            headers: {
              "Content-Type": "image/png",
              "Cache-Control": "no-store"
            }
          });
        }

        return Response.json(
          { error: "Agnes returned no image" },
          { status: 502 }
        );

      } catch (error) {
        return Response.json(
          { error: error.message || "Image generation failed" },
          { status: 500 }
        );
      }
    }

    // WEBSITE ASSETS
    if (!env.ASSETS) {
      return new Response("ASSETS binding missing", {
        status: 500
      });
    }

    return env.ASSETS.fetch(request);
  }
};
