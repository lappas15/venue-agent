export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return res.status(500).json({ error: "API key not configured." });

  // Strip tools from the body — we'll add web_search correctly server-side
  const { tools, ...rest } = req.body;

  const body = {
    ...rest,
    tools: [
      {
        type: "web_search_20250305",
        name: "web_search",
      }
    ]
  };

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "anthropic-beta": "web-search-2025-03-05",
      },
      body: JSON.stringify(body),
    });

    const data = await response.json();

    if (!response.ok) {
      // Return the full Anthropic error so we can see exactly what's wrong
      console.error("Anthropic error:", JSON.stringify(data));
      return res.status(response.status).json({
        anthropic_error: data,
        request_body_sent: body,
      });
    }

    return res.status(200).json(data);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}
