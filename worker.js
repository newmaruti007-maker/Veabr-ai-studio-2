if (url.pathname === "/api/image" && request.method === "POST") {
  try {
    const token = String(env.HF_TOKEN || "").trim();
    if (!token) {
      return Response.json({ error: "HF_TOKEN missing" }, { status: 500 });
    }

    const body = await request.json();
    const prompt = String(body.prompt || "").trim();

    if (!prompt) {
      return Response.json({ error: "Prompt required" }, { status: 400 });
    }

    const response = await fetch(
      "https://router.huggingface.co/fal-ai/v1/images/generations",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "fal-ai/flux/dev",
          prompt
        })
      }
    );

    const result = await response.json();

    if (!response.ok) {
      return Response.json(
        { error: result.error || "Hugging Face image error" },
        { status: response.status }
      );
    }

    return Response.json(result);
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}
