import { initApiRequest, stripHtml, callGeminiJson, loadMergedGoldenExamples, formatFewShotBlock } from './_gemini.js';

const normalizeText = (s) => String(s).toLowerCase().replace(/\s+/g, ' ').trim();

export default async function handler(req, res) {
  const ctx = initApiRequest(req, res);
  if (!ctx) return;

  const { feedback, reviewCount, goldenExamples } = ctx.body;
  if (!feedback) return res.status(400).json({ error: '`feedback` is required.' });

  let reviews = Array.isArray(feedback)
    ? feedback.map(stripHtml)
    : typeof feedback === 'string'
      ? feedback.split(/\n{2,}/).map(stripHtml).filter(Boolean)
      : null;

  if (!reviews) return res.status(400).json({ error: '`feedback` must be a string or array.' });
  if (reviews.length < 3) return res.status(400).json({ error: 'At least 3 reviews are required.' });
  if (reviews.length > 500) return res.status(400).json({ error: 'Maximum 500 reviews per request.' });

  const originalCount = reviews.length;
  const sampled = originalCount > 50;
  if (sampled) {
    const step = originalCount / 50;
    reviews = Array.from({ length: 50 }, (_, i) => reviews[Math.round(i * step)]);
  }

  const totalReviews = reviewCount ?? originalCount;
  const reviewsBlock = reviews
    .map((r, i) => `REV-${String(i + 1).padStart(2, '0')}: ${r}`)
    .join('\n\n');

  const golden = loadMergedGoldenExamples(goldenExamples);
  const fewShotBlock = formatFewShotBlock(golden);
  const fewShotCount = golden.theme_examples.length + golden.roadmap_examples.length + golden.negative_patterns.length;

  const systemInstruction =
    'You are a Principal Product Manager. Analyze customer feedback and return strictly raw JSON matching the schema.';

  const userPrompt = `Analyze these ${reviews.length} customer reviews (${sampled ? `sampled from ${originalCount}` : 'all'}; total=${totalReviews}).
${fewShotBlock}
RULES:
1. Quotes MUST be verbatim substrings from the provided reviews. Use exact review_id (REV-XX).
2. Tag language per review/quote: "english", "hinglish", or "hindi".
3. Flag churn intent (uninstall, switching to, worst app, scam, fraud, bakwas, delete, etc.) per theme.
4. Detect competitor mentions (Paytm, PhonePe, GPay, Zomato, Swiggy, Amazon, Flipkart, Meesho, Ola, Uber, CRED, etc.) with mention_count, context, and review_ids.
5. Return 3-6 themes (low_confidence: true if <5% share) and 3 prioritized roadmap items (priority_score 1-3) citing explicit counts, churn %, and 2-3 engineering_triage_questions.

REVIEWS:
${reviewsBlock}

Schema:
{
  "themes": [{
    "theme_id": "theme_01", "cluster_id": 1, "theme_name": "3-6 word title", "one_line_summary": "...",
    "review_count": 10, "share_of_total_pct": 25.0, "low_confidence": false,
    "churn_count": 4, "churn_rate_pct": 40.0, "priority_score": 1,
    "top_churn_triggers": ["uninstalled"],
    "quotes": [{"review_id": "REV-01", "quote": "verbatim text", "channel": "Play Store Review", "verbatim_verified": true, "language": "english"}],
    "channels": ["Play Store Review"],
    "language_breakdown": {"english": 8, "hinglish": 2}
  }],
  "recommendations": [{
    "roadmap_item": "...", "reason": "...", "success_metric": "...", "risk": "...",
    "supporting_review_ids": ["REV-01"], "theme_id": "theme_01", "theme_name": "...",
    "engineering_triage_questions": ["Question 1?", "Question 2?"]
  }],
  "competitors": [{"name": "PhonePe", "mention_count": 3, "context": "...", "review_ids": ["REV-03"]}]
}`;

  const t0 = Date.now();
  let analysis;
  try {
    analysis = await callGeminiJson({ apiKey: ctx.apiKey, systemInstruction, userPrompt, temperature: 0.1 });
  } catch (err) {
    return res.status(502).json({ error: err.message });
  }

  const normalizedCorpus = reviews.map(normalizeText);
  let verbatimVerified = 0;
  let verbatimTotal = 0;

  (analysis.themes ?? []).forEach((theme) => {
    (theme.quotes ?? []).forEach((q) => {
      verbatimTotal++;
      const needle = normalizeText(q.quote || '');
      const ok = needle.length > 0 && normalizedCorpus.some((rev) => rev.includes(needle));
      q.verbatim_verified = ok;
      if (ok) verbatimVerified++;
    });
  });

  const totalChurned = (analysis.themes ?? []).reduce((sum, t) => sum + (Number(t.churn_count) || 0), 0);
  const totalThemeReviews = (analysis.themes ?? []).reduce((sum, t) => sum + (Number(t.review_count) || 0), 0);
  const churnDenom = totalThemeReviews > 0 ? totalThemeReviews : reviews.length;

  analysis.totalReviews = totalReviews;
  analysis.overallChurnRate = churnDenom > 0
    ? Math.min(100, Math.round((totalChurned / churnDenom) * 1000) / 10)
    : 0;
  analysis.competitors ??= [];
  analysis.model_telemetry = {
    model: 'gemini-2.0-flash',
    reviews_analyzed: reviews.length,
    themes_found: (analysis.themes ?? []).length,
    verbatim_verified: verbatimVerified,
    verbatim_total: verbatimTotal,
    few_shot_count: fewShotCount,
    latency_ms: Date.now() - t0,
    timestamp: new Date().toISOString()
  };

  if (sampled) analysis._sampling_note = `Sampled 50 of ${originalCount} reviews.`;
  return res.status(200).json(analysis);
}
