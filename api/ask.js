import { initApiRequest, stripHtml, callGeminiJson } from './_gemini.js';

export default async function handler(req, res) {
  const ctx = initApiRequest(req, res);
  if (!ctx) return;

  const { question, themes, reviews } = ctx.body;
  if (!question || typeof question !== 'string' || !question.trim()) {
    return res.status(400).json({ error: '`question` is required.' });
  }

  const reviewList = Array.isArray(reviews) ? reviews.slice(0, 50).map(stripHtml) : [];
  const hasThemes = Array.isArray(themes) && themes.length > 0;
  if (!hasThemes && reviewList.length === 0) {
    return res.status(400).json({ error: 'Provide `themes` or `reviews` as context.' });
  }

  const contextParts = [];
  if (hasThemes) contextParts.push(`## THEMES\n${JSON.stringify(themes, null, 2)}`);
  if (reviewList.length > 0) {
    contextParts.push(
      `## REVIEWS\n` + reviewList.map((r, i) => `REV-${String(i + 1).padStart(2, '0')}: ${r}`).join('\n\n')
    );
  }

  const systemInstruction =
    'You are a PM research assistant. Answer ONLY from the provided evidence, citing review_id (REV-XX) and verbatim quotes. Return raw JSON only.';

  const userPrompt = `${contextParts.join('\n\n')}

## QUESTION
${question.trim()}

Return JSON:
{
  "answer": "Evidence-based answer citing review IDs inline.",
  "citations": [{"review_id": "REV-01", "quote": "verbatim quote", "relevance": "why it applies"}],
  "confidence": "high|medium|low",
  "follow_up_questions": ["Follow-up question 1?", "Follow-up question 2?"]
}`;

  try {
    const result = await callGeminiJson({ apiKey: ctx.apiKey, systemInstruction, userPrompt, temperature: 0.2 });
    return res.status(200).json({
      answer: result.answer ?? 'No answer generated.',
      citations: Array.isArray(result.citations) ? result.citations : [],
      confidence: ['high', 'medium', 'low'].includes(result.confidence) ? result.confidence : 'low',
      follow_up_questions: Array.isArray(result.follow_up_questions) ? result.follow_up_questions.slice(0, 3) : []
    });
  } catch (err) {
    return res.status(502).json({ error: err.message });
  }
}
