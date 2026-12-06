
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // API KEY CLEANUP
    const apiKey = String(env.AGNES_API_KEY || "")
      .replace(/\s+/g, "");

    // TEXT GENERATION
    if (url.pathname === "/api/generate") {
      if (request.method !== "POST") {
        return Response.json(
          { error: "Only POST requests are allowed" },
          { status: 405 }
        );
      }

      try {
        if (!apiKey) {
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
              "Authorization": `Bearer ${apiKey}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              model: "agnes-2.5-flash",
              messages: [
                {
                  role: "user",
                  content: prompt
                }
              ],
              temperature: 0.8,
              max_tokens: 2048
            })
          }
        );

        const raw = await response.text();
        let result = {};

        try {
          result = JSON.parse(raw);
        } catch {
          result = {};
        }

        if (!response.ok) {
          return Response.json(
            {
              error:
                result.error?.message ||
                result.message ||
                raw ||
                "Agnes text API error"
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
          { error: String(error.message || error) },
          { status: 500 }
        );
      }
    }

    // IMAGE GENERATION
    if (url.pathname === "/api/image") {
      if (request.method !== "POST") {
        return Response.json(
          { error: "Only POST requests are allowed" },
          { status: 405 }
        );
      }

      try {
        if (!apiKey) {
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
              "Authorization": `Bearer ${apiKey}`,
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

        const raw = await response.text();
        let result = {};

        try {
          result = JSON.parse(raw);
        } catch {
          result = {};
        }

        if (!response.ok) {
          return Response.json(
            {
              error:
                result.error?.message ||
                result.message ||
                raw ||
                "Agnes image API error"
            },
            { status: response.status }
          );
        }

        const item = result.data?.[0];

        // IMAGE URL RESPONSE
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

        // BASE64 IMAGE RESPONSE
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
          { error: String(error.message || error) },
          { status: 500 }
        );
      }
    }

    // AGNES VIDEO GENERATION
    if (url.pathname === "/api/video" && request.method === "POST") {
      try {
        const apiKey = String(env.AGNES_API_KEY || "").trim();

        if (!apiKey) {
          return Response.json(
            { error: "AGNES_API_KEY secret missing" },
            { status: 500 }
          );
        }

        const body = await request.json();
        const prompt = String(body.prompt || "").trim();

        if (!prompt) {
          return Response.json(
            { error: "Video prompt is required" },
            { status: 400 }
          );
        }

        const seconds = Math.min(
          12,
          Math.max(4, parseInt(body.seconds, 10) || 10)
        );

        const response = await fetch(
          "https://apihub.agnes-ai.com/v1/videos",
          {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${apiKey}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              model: "agnes-video-2.5-flash",
              prompt,
              mode: "text",
              seconds: String(seconds),
              size: "720P",
              aspect_ratio: body.aspect_ratio || "9:16",
              n: 1
            })
          }
        );

        const result = await response.json();

        if (!response.ok) {
          return Response.json(
            {
              error: result.error?.message ||
                result.message || "Agnes video API error"
            },
            { status: response.status }
          );
        }

        if (!result.video_id) {
          return Response.json(
            { error: "Video ID મળ્યો નથી", details: result },
            { status: 502 }
          );
        }

        return Response.json({
          video_id: result.video_id,
          status: result.status || "processing"
        });

      } catch (error) {
        return Response.json(
          { error: String(error.message || error) },
          { status: 500 }
        );
      }
    }

    // CHECK VIDEO STATUS
    if (url.pathname === "/api/video-status" && request.method === "GET") {
      try {
        const apiKey = String(env.AGNES_API_KEY || "").trim();
        const videoId = url.searchParams.get("video_id");

        if (!apiKey || !videoId) {
          return Response.json(
            { error: "API key or video_id missing" },
            { status: 400 }
          );
        }

        const checkUrl =
          "https://apihub.agnes-ai.com/agnesapi?video_id=" +
          encodeURIComponent(videoId) +
          "&model_name=agnes-video-2.5-flash";

        const response = await fetch(checkUrl, {
          headers: {
            "Authorization": `Bearer ${apiKey}`
          }
        });

        const result = await response.json();

        if (!response.ok) {
          return Response.json(
            { error: result.error?.message ||
                result.message || "Video status check failed" },
            { status: response.status }
          );
        }

        return Response.json({
          status: result.status,
          progress: result.progress,
          url: result.url || null,
          error: result.error || null
        });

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
