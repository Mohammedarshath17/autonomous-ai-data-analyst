import model from "./model.json";
import type { Metric } from "./data";
const vocabulary = new Map(model.terms.map((word, i) => [word, i]));
// Reproduce scikit-learn's char_wb analyzer and cosine similarity in a private tab.
export function classify(question: string): Metric | null {
  const x = new Float64Array(vocabulary.size);
  for (const token of question.toLowerCase().split(/\s+/)) {
    if (!token) continue;
    const word = " " + token + " ";
    for (let n = 3; n <= 5; n++) {
      for (let j = 0; j <= Math.max(word.length - n, 0); j++) {
        const index = vocabulary.get(word.slice(j, j + n));
        if (index !== undefined) x[index] += model.idf[index];
      }
      if (n >= word.length) break;
    }
  }
  const norm = Math.hypot(...x);
  if (!norm) return null;
  let best = 0.32,
    metric: Metric | null = null;
  for (const e of model.examples) {
    const score = e.weights.reduce((sum, [j, w]) => sum + x[j] * w, 0) / norm;
    if (score > best) {
      best = score;
      metric = e.metric as Metric;
    }
  }
  return metric;
}
