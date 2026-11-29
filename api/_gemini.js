import fs from 'node:fs';
import path from 'node:path';

const GEMINI_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';

export const stripHtml = (str) =>
  String(str).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

export function initApiRequest(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Content-Type', 'application/json');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return null;
  }
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed. Use POST.' });
    return null;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(500).json({ error: 'GEMINI_API_KEY environment variable is not set.' });
    return null;
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body ?? {});
    return { apiKey, body };
  } catch {
    res.status(400).json({ error: 'Invalid JSON body.' });
    return null;
  }
}

export function loadMergedGoldenExamples(clientExamples) {
  let base = { theme_examples: [], roadmap_examples: [], negative_patterns: [] };
  try {
    const filePath = path.join(process.cwd(), 'data', 'golden_examples.json');
    if (fs.existsSync(filePath)) {
      base = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    }
  } catch {
    // Non-fatal if repo baseline file is absent
  }

  const mergeUnique = (a = [], b = [], keyFn) => {
    const map = new Map();
    [...a, ...b].forEach((item) => {
      if (item && keyFn(item)) map.set(keyFn(item), item);
    });
    return Array.from(map.values());
  };

  return {
    theme_examples: mergeUnique(base.theme_examples, clientExamples?.theme_examples, (x) => x.theme_name).slice(-4),
    roadmap_examples: mergeUnique(base.roadmap_examples, clientExamples?.roadmap_examples, (x) => x.roadmap_item).slice(-4),
    negative_patterns: mergeUnique(base.negative_patterns, clientExamples?.negative_patterns, (x) => x.bad_example).slice(-3)
  };
}

export function formatFewShotBlock(golden) {
  const parts = [];
  if (golden.theme_examples.length) {
    parts.push(
      'Approved Theme Standards:\n' +
        golden.theme_examples
          .map((e) => `- "${e.theme_name}": ${e.one_line_summary}${e.note ? ` (${e.note})` : ''}`)
          .join('\n')
    );
  }
  if (golden.roadmap_examples.length) {
    parts.push(
      'Approved Roadmap Standards:\n' +
        golden.roadmap_examples
          .map((r) => `- "${r.roadmap_item}" | Metric: ${r.success_metric} | Risk: ${r.risk}`)
          .join('\n')
    );
  }
  if (golden.negative_patterns.length) {
    parts.push(
      'Avoid These Anti-Patterns:\n' +
        golden.negative_patterns.map((n) => `- BAD: "${n.bad_example}" -> Why: ${n.reason}`).join('\n')
    );
  }
  return parts.length ? `\nPM CALIBRATION EXAMPLES (LEARNED FROM PRIOR PM FEEDBACK):\n${parts.join('\n\n')}\n` : '';
}

export async function callGeminiJson({ apiKey, systemInstruction, userPrompt, temperature = 0.1 }) {
  const response = await fetch(`${GEMINI_URL}?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      generationConfig: { temperature, response_mime_type: 'application/json' }
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Gemini API ${response.status}: ${errText}`);
  }

  const raw = await response.json();
  const text = raw?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Gemini returned an empty response.');

  const cleaned = text.replace(/^```json\s*/i, '').replace(/\s*```$/i, '').trim();
  return JSON.parse(cleaned);
}
