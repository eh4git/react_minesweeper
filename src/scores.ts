export const difficulties = ["easy", "intermediate", "hard", "expert"] as const;
export type Difficulty = (typeof difficulties)[number];
export type Scores = Partial<Record<Difficulty, number>>;
const storageKey = "minesweeper.best-times.v1";

export function recordBest(scores: Scores, difficulty: Difficulty, time: number): Scores {
  const previous = scores[difficulty];
  return previous === undefined || time < previous ? { ...scores, [difficulty]: time } : scores;
}

export function loadScores(): Scores {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "{}");
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const result: Scores = {};
    for (const difficulty of difficulties) {
      const score = (value as Record<string, unknown>)[difficulty];
      if (typeof score === "number" && Number.isSafeInteger(score) && score >= 0) result[difficulty] = score;
    }
    return result;
  } catch { return {}; }
}

export function saveScores(scores: Scores): void {
  try { localStorage.setItem(storageKey, JSON.stringify(scores)); } catch { /* Keep scores for this session when storage is unavailable. */ }
}
