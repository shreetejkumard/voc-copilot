// d:\VOC\api\analyze.js
// Vercel Serverless Function — VoC Analysis via Gemini 2.0 Flash
// POST /api/analyze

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

  const { feedback, reviewCount } = body ?? {};

  if (!feedback) {
    return res.status(400).json({ error: '`feedback` is required.' });
  }

  // ── Normalise reviews to array ────────────────────────────────────────────
  let reviews;
  if (Array.isArray(feedback)) {
    reviews = feedback.map(String);
  } else if (typeof feedback === 'string') {
    reviews = feedback.split(/\n{2,}/).map(s => s.trim()).filter(Boolean);
  } else {
    return res.status(400).json({ error: '`feedback` must be a string or array of strings.' });
  }

  // ── Validation ────────────────────────────────────────────────────────────
  if (reviews.length < 3) {
    return res.status(400).json({ error: 'At least 3 reviews are required for meaningful analysis.' });
  }
  if (reviews.length > 500) {
    return res.status(400).json({ error: 'Maximum 500 reviews are allowed per request.' });
  }

  // ── Strip HTML from reviews ───────────────────────────────────────────────
  const stripHtml = (str) => str.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  reviews = reviews.map(stripHtml);

  // ── Sample if > 50 reviews ────────────────────────────────────────────────
  const originalCount = reviews.length;
  let sampled = false;
  if (reviews.length > 50) {
    // Evenly-spaced sample to preserve distribution
    const step = reviews.length / 50;
    reviews = Array.from({ length: 50 }, (_, i) => reviews[Math.round(i * step)]);
    sampled = true;
  }

  const totalReviews = reviewCount ?? originalCount;

  // ── Build numbered reviews block ──────────────────────────────────────────
  const reviewsBlock = reviews
    .map((r, i) => `REV-${String(i + 1).padStart(2, '0')}: ${r}`)
    .join('\n\n');

  // ── Gemini prompt ─────────────────────────────────────────────────────────
  const systemInstruction = `You are a Principal Product Manager at Google. 
Analyze customer feedback and return structured JSON only. 
No markdown, no prose — raw JSON adhering exactly to the schema provided.`;

  const userPrompt = `Analyze the following ${reviews.length} customer reviews (${sampled ? `sampled from ${originalCount} total` : `all ${originalCount}`} reviews; total reviews being analyzed: ${totalReviews}).

RULES:
1. Quotes MUST be verbatim substrings from the provided reviews. Do NOT paraphrase. Copy exact text.
2. Use the exact review_id format REV-XX (e.g. REV-01, REV-12).
3. Detect language per review/quote: "english", "hinglish" (Hindi-English mix), or "hindi".
4. Churn detection: flag reviews containing words/phrases like uninstall, uninstalled, switching to, worst app, scam, fraud, bakwas, delete, deleted, never using again, moving to, switched to as churned (churn_count / churn_rate_pct per theme).
5. Competitor detection: scan ALL reviews for mentions of Paytm, PhonePe, GPay, Google Pay, Zomato, Swiggy, Amazon, Flipkart, Meesho, Ola, Uber, CRED, Razorpay, BharatPe, Juspay, etc. Report each with mention_count, context sentence, and review_ids.
6. Generate 3–6 themes. For low-confidence themes (< 5% share), set low_confidence: true.
7. Generate exactly 3 roadmap recommendations, priority_score 1 (P0) to 3 (P2). Each recommendation must cite explicit customer counts and churn percentages. Include 2–3 engineering_triage_questions per item.
8. theme_name must be 3–6 words, written as an executive title (e.g. "Payment Failure UX Broken").
9. share_of_total_pct is percentage of total reviews (${totalReviews}) that mention this theme.

REVIEWS:
${reviewsBlock}

Return ONLY valid JSON matching this schema exactly:
{
  "themes": [
    {
      "theme_id": "theme_01",
      "cluster_id": 1,
      "theme_name": "...",
      "one_line_summary": "...",
      "review_count": 15,
      "share_of_total_pct": 35.7,
      "low_confidence": false,
      "churn_count": 8,
      "churn_rate_pct": 53.3,
      "priority_score": 1,
      "top_churn_triggers": ["uninstalled", "switching to competitor"],
      "quotes": [
        {
          "review_id": "REV-01",
          "quote": "verbatim quote from review",
          "channel": "Play Store Review",
          "verbatim_verified": true,
          "language": "english"
        }
      ],
      "channels": ["Play Store Review"],
      "language_breakdown": {"english": 10, "hinglish": 3, "hindi": 2}
    }
  ],
  "recommendations": [
    {
      "roadmap_item": "...",
      "reason": "... citing explicit customer count and churn %",
      "success_metric": "measurable 90-day target",
      "risk": "engineering trade-off",
      "supporting_review_ids": ["REV-01", "REV-02"],
      "theme_id": "theme_01",
      "theme_name": "...",
      "engineering_triage_questions": [
        "Question 1?",
        "Question 2?"
      ]
    }
  ],
  "competitors": [
    {
      "name": "PhonePe",
      "mention_count": 12,
      "context": "users switching to PhonePe due to UPI reliability",
      "review_ids": ["REV-03", "REV-07"]
    }
  ],
  "model_telemetry": {
    "model": "gemini-2.0-flash",
    "reviews_analyzed": ${reviews.length},
    "themes_found": 0,
    "verbatim_verified": 0,
    "verbatim_total": 0,
    "latency_ms": 0,
    "timestamp": "${new Date().toISOString()}"
  }
}`;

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
      temperature: 0.1,
      response_mime_type: 'application/json'
    }
  };

  const t0 = Date.now();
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
  const latencyMs = Date.now() - t0;

  // ── Extract and parse Gemini's JSON output ────────────────────────────────
  let analysisResult;
  try {
    const textContent = geminiRaw?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!textContent) {
      return res.status(502).json({ error: 'Gemini returned an empty response.', raw: geminiRaw });
    }
    // Strip markdown code fences if present (defensive)
    const cleaned = textContent.replace(/^```json\s*/i, '').replace(/\s*```$/i, '').trim();
    analysisResult = JSON.parse(cleaned);
  } catch (err) {
    return res.status(502).json({ error: `Failed to parse Gemini JSON output: ${err.message}` });
  }

  // ── Verbatim verification pass ────────────────────────────────────────────
  const normalise = (s) => s.toLowerCase().replace(/\s+/g, ' ').trim();
  const normalisedReviews = reviews.map(normalise);

  let verbatimVerified = 0;
  let verbatimTotal = 0;

  if (Array.isArray(analysisResult.themes)) {
    for (const theme of analysisResult.themes) {
      if (Array.isArray(theme.quotes)) {
        for (const q of theme.quotes) {
          verbatimTotal++;
          const normQuote = normalise(q.quote ?? '');
          const isVerified = normalisedReviews.some(r => r.includes(normQuote));
          q.verbatim_verified = isVerified;
          if (isVerified) verbatimVerified++;
        }
      }
    }
  }

  // ── Patch telemetry ───────────────────────────────────────────────────────
  if (analysisResult.model_telemetry) {
    analysisResult.model_telemetry.latency_ms = latencyMs;
    analysisResult.model_telemetry.reviews_analyzed = reviews.length;
    analysisResult.model_telemetry.themes_found = analysisResult.themes?.length ?? 0;
    analysisResult.model_telemetry.verbatim_verified = verbatimVerified;
    analysisResult.model_telemetry.verbatim_total = verbatimTotal;
    analysisResult.model_telemetry.timestamp = new Date().toISOString();
    analysisResult.model_telemetry.model = 'gemini-2.0-flash';
  }

  // ── Attach sampling note if applicable ───────────────────────────────────
  if (sampled) {
    analysisResult._sampling_note = `Analysis based on a representative sample of 50 reviews (out of ${originalCount} provided). Increase coverage by batching requests.`;
  }

  return res.status(200).json(analysisResult);
}
