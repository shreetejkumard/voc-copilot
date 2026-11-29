// d:\VOC\api\ask.js
// Vercel Serverless Function — PM Follow-up Q&A via Gemini 2.0 Flash
// POST /api/ask

export default async function handler(req, res) {
  // ── CORS headers ──────────────────────────────────────────────────────────
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Content-Type', 'application/json');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  // ── API key ───────────────────────────────────────────────────────────────
  const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
  if (!GEMINI_API_KEY) {
    return res.status(500).json({ error: 'GEMINI_API_KEY environment variable is not set.' });
  }

  // ── Parse body ────────────────────────────────────────────────────────────
  let body;
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  } catch {
    return res.status(400).json({ error: 'Invalid JSON body.' });
  }

  const { question, themes, reviews } = body ?? {};

  if (!question || typeof question !== 'string' || question.trim().length === 0) {
    return res.status(400).json({ error: '`question` is required and must be a non-empty string.' });
  }

  if (!themes && (!reviews || reviews.length === 0)) {
    return res.status(400).json({ error: 'At least one of `themes` or `reviews` must be provided as context.' });
  }

  // ── Sanitise and cap reviews ──────────────────────────────────────────────
  const stripHtml = (str) => str.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

  let reviewList = [];
  if (Array.isArray(reviews) && reviews.length > 0) {
    // Cap at 50 to stay within token limits
    reviewList = reviews.slice(0, 50).map(String).map(stripHtml);
  }

  // ── Build context sections ────────────────────────────────────────────────
  const themesSection = themes && Array.isArray(themes) && themes.length > 0
    ? `## THEMES FROM PRIOR ANALYSIS\n${JSON.stringify(themes, null, 2)}`
    : '';

  const reviewsSection = reviewList.length > 0
    ? `## RAW CUSTOMER REVIEWS (numbered for citation)\n` +
      reviewList.map((r, i) => `REV-${String(i + 1).padStart(2, '0')}: ${r}`).join('\n\n')
    : '';

  if (!themesSection && !reviewsSection) {
    return res.status(400).json({ error: 'No usable context was found in `themes` or `reviews`.' });
  }

  // ── Gemini prompt ─────────────────────────────────────────────────────────
  const systemInstruction = `You are a Product Manager's research assistant. 
Answer the PM's question using ONLY evidence from the provided customer reviews and theme analysis. 
For each key point, cite the exact review_id (REV-XX) and a verbatim quote from that review. 
Do NOT invent information not present in the reviews. 
If the reviews don't contain enough evidence to answer confidently, state that explicitly.
Return ONLY valid JSON — no markdown, no prose outside the JSON.`;

  const userPrompt = `${themesSection}

${reviewsSection}

## PM QUESTION
${question.trim()}

Return ONLY valid JSON matching this schema exactly:
{
  "answer": "Full evidence-based answer to the PM's question, citing review IDs inline (e.g. 'As REV-03 notes...')",
  "citations": [
    {
      "review_id": "REV-03",
      "quote": "verbatim quote from that review",
      "relevance": "one sentence explaining why this quote answers the question"
    }
  ],
  "confidence": "high|medium|low",
  "follow_up_questions": [
    "Specific follow-up question 1 the PM should investigate next?",
    "Specific follow-up question 2?"
  ]
}

Confidence guide:
- "high": 5+ reviews directly address the question
- "medium": 2–4 reviews partially address the question
- "low": fewer than 2 reviews touch on the topic`;

  // ── Call Gemini ───────────────────────────────────────────────────────────
  const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`;

  const geminiPayload = {
    system_instruction: {
      parts: [{ text: systemInstruction }]
    },
    contents: [
      {
        role: 'user',
        parts: [{ text: userPrompt }]
      }
    ],
    generationConfig: {
      temperature: 0.2,
      response_mime_type: 'application/json'
    }
  };

  let geminiRaw;
  try {
    const geminiRes = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(geminiPayload)
    });

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      return res.status(502).json({ error: `Gemini API error ${geminiRes.status}: ${errText}` });
    }

    geminiRaw = await geminiRes.json();
  } catch (err) {
    return res.status(502).json({ error: `Failed to reach Gemini API: ${err.message}` });
  }

  // ── Extract and parse Gemini's JSON output ────────────────────────────────
  let qaResult;
  try {
    const textContent = geminiRaw?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!textContent) {
      return res.status(502).json({ error: 'Gemini returned an empty response.', raw: geminiRaw });
    }
    // Strip markdown code fences if present (defensive)
    const cleaned = textContent.replace(/^```json\s*/i, '').replace(/\s*```$/i, '').trim();
    qaResult = JSON.parse(cleaned);
  } catch (err) {
    return res.status(502).json({ error: `Failed to parse Gemini JSON output: ${err.message}` });
  }

  // ── Ensure required fields exist (graceful defaults) ──────────────────────
  qaResult.answer = qaResult.answer ?? 'No answer generated.';
  qaResult.citations = Array.isArray(qaResult.citations) ? qaResult.citations : [];
  qaResult.confidence = ['high', 'medium', 'low'].includes(qaResult.confidence)
    ? qaResult.confidence
    : 'low';
  qaResult.follow_up_questions = Array.isArray(qaResult.follow_up_questions)
    ? qaResult.follow_up_questions
    : [];

  return res.status(200).json(qaResult);
}
