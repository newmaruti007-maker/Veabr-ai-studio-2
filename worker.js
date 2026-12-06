const ALLOWED_ORIGINS = [
  "https://newmaruti007-maker.github.io",
  "https://vabra-ai-studio.netlify.app"
];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";

    const corsHeaders = {
      "Access-Control-Allow-Origin": ALLOWED_ORIGINS.includes(origin)
        ? origin
        : ALLOWED_ORIGINS[0],
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Access-Control-Max-Age": "86400",
      "Vary": "Origin"
    };

    function json(data, status = 200) {
      return Response.json(data, {
        status,
        headers: {
          ...corsHeaders,
          "Cache-Control": "no-store"
        }
      });
    }

    async function readJson(response) {
      const raw = await response.text();

      try {
        return JSON.parse(raw);
      } catch {
        return { message: raw || "Invalid API response" };
      }
    }

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders
      });
    }

    const apiKey = String(env.AGNES_API_KEY || "").trim();

    // =================================
    // TEXT GENERATION
    // =================================
    if (url.pathname === "/api/generate") {
      if (request.method !== "POST") {
        return json({ error: "Only POST requests allowed" }, 405);
      }

      try {
        if (!apiKey) {
          return json({ error: "AGNES_API_KEY secret missing" }, 500);
        }

        const body = await request.json();
        const prompt = String(body.prompt || "").trim();

        if (!prompt) {
          return json({ error: "Prompt is required" }, 400);
        }

        const response = await fetch(
          "https://apihub.agnes-ai.com/v1/chat/completions",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${apiKey}`,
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

        const result = await readJson(response);

        if (!response.ok) {
          return json({
            error: result.error?.message || result.message || "Agnes text API error"
          }, response.status);
        }

        const answer =
          result.choices?.[0]?.message?.content || "";

        if (!answer) {
          return json({ error: "Agnes returned an empty response" }, 502);
        }

        return json({ text: answer });

      } catch (error) {
        return json({
          error: String(error.message || error)
        }, 500);
      }
    }

    // =================================
    // IMAGE GENERATION
    // =================================
    if (url.pathname === "/api/image") {
      if (request.method !== "POST") {
        return json({ error: "Only POST requests allowed" }, 405);
      }

      try {
        if (!apiKey) {
          return json({ error: "AGNES_API_KEY secret missing" }, 500);
        }

        const body = await request.json();
        const prompt = String(body.prompt || "").trim();

        if (!prompt) {
          return json({ error: "Image prompt is required" }, 400);
        }

        const extraBody = {
          ratio: body.ratio || "1:1",
          response_format: "url"
        };

        if (body.image?.data && body.image?.mime_type) {
          extraBody.image = [
            `data:${body.image.mime_type};base64,${body.image.data}`
          ];
        }

        const response = await fetch(
          "https://apihub.agnes-ai.com/v1/images/generations",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${apiKey}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              model: "agnes-image-2.5-flash",
              prompt,
              size: "1K",
              extra_body: extraBody
            })
          }
        );

        const result = await readJson(response);

        if (!response.ok) {
          return json({
            error: result.error?.message || result.message || "Agnes image API error"
          }, response.status);
        }

        const item = result.data?.[0];

        if (item?.url) {
          const imageResponse = await fetch(item.url);

          if (!imageResponse.ok) {
            return json({ error: "Could not download generated image" }, 502);
          }

          return new Response(imageResponse.body, {
            headers: {
              ...corsHeaders,
              "Content-Type":
                imageResponse.headers.get("Content-Type") || "image/png",
              "Cache-Control": "no-store"
            }
          });
        }

        if (item?.b64_json) {
          const bytes = Uint8Array.from(
            atob(item.b64_json),
            c => c.charCodeAt(0)
          );

          return new Response(bytes, {
            headers: {
              ...corsHeaders,
              "Content-Type": "image/png",
              "Cache-Control": "no-store"
            }
          });
        }

        return json({ error: "Agnes returned no image" }, 502);

      } catch (error) {
        return json({
          error: String(error.message || error)
        }, 500);
      }
    }

    // =================================
    // VIDEO GENERATION
    // =================================
    if (url.pathname === "/api/video") {
      if (request.method !== "POST") {
        return json({ error: "Only POST requests allowed" }, 405);
      }

      try {
        if (!apiKey) {
          return json({ error: "AGNES_API_KEY secret missing" }, 500);
        }

        const body = await request.json();
        const prompt = String(body.prompt || "").trim();

        if (!prompt) {
          return json({ error: "Video prompt is required" }, 400);
        }

        const seconds = Math.min(
          12,
          Math.max(4, parseInt(body.seconds, 10) || 10)
        );

        const hasImage = Boolean(
          body.image?.data && body.image?.mime_type
        );

        const payload = {
          model: "agnes-video-2.5-flash",
          prompt,
          mode: hasImage ? "img2video" : "text",
          seconds: String(seconds),
          size: "720P",
          aspect_ratio: body.aspect_ratio || "9:16",
          n: 1
        };

        if (hasImage) {
          payload.first_frame =
            `data:${body.image.mime_type};base64,${body.image.data}`;
        }

        const response = await fetch(
          "https://apihub.agnes-ai.com/v1/videos",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${apiKey}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify(payload)
          }
        );

        const result = await readJson(response);

        if (!response.ok) {
          return json({
            error: result.error?.message || result.message || "Agnes video API error"
          }, response.status);
        }

        const videoId =
          result.video_id || result.id || result.task_id;

        if (!videoId) {
          return json({
            error: "Video ID મળ્યો નથી.",
            details: result
          }, 502);
        }

        return json({
          video_id: videoId,
          status: result.status || "processing"
        });

      } catch (error) {
        return json({
          error: String(error.message || error)
        }, 500);
      }
    }

    // =================================
    // VIDEO STATUS
    // =================================
    if (url.pathname === "/api/video-status") {
      if (request.method !== "GET") {
        return json({ error: "Only GET requests allowed" }, 405);
      }

      try {
        if (!apiKey) {
          return json({ error: "AGNES_API_KEY secret missing" }, 500);
        }

        const videoId = url.searchParams.get("video_id");

        if (!videoId) {
          return json({ error: "video_id missing" }, 400);
        }

        const response = await fetch(
          "https://apihub.agnes-ai.com/agnesapi?video_id=" +
          encodeURIComponent(videoId) +
          "&model_name=agnes-video-2.5-flash",
          {
            headers: {
              Authorization: `Bearer ${apiKey}`
            }
          }
        );

        const result = await readJson(response);

        if (!response.ok) {
          return json({
            error: result.error?.message || result.message || "Video status check failed"
          }, response.status);
        }

        return json({
          status: result.status || "processing",
          progress: result.progress ?? null,
          url:
            result.url ||
            result.video_url ||
            result.metadata?.url ||
            null,
          error: result.error || result.message || null
        });

      } catch (error) {
        return json({
          error: String(error.message || error)
        }, 500);
      }
    }

    // =================================
    // WEBSITE ASSETS
    // =================================
    if (env.ASSETS) {
      const response = await env.ASSETS.fetch(request);
      const headers = new Headers(response.headers);

      Object.entries(corsHeaders).forEach(([key, value]) => {
        headers.set(key, value);
      });

      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers
      });
    }

    return json({ error: "ASSETS binding missing" }, 500);
  }
};
