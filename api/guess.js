import { PUZZLES } from "./_puzzles.js";
import { FREEPLAY_QUESTIONS } from "./_freeplay.js";

export default function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { mode, puzzleDate, questionId, guess } = req.body || {};

  let q = null;
  if (mode === "freeplay") {
    q = FREEPLAY_QUESTIONS.find((item) => item.id === questionId);
  } else {
    const puzzle = PUZZLES.find((p) => p.date === puzzleDate);
    q = puzzle?.questions?.[questionId];
  }

  if (!q) {
    return res.status(404).json({ error: "Question not found" });
  }

  let score = 0;
  let tier = "far";

  if (Number.isFinite(guess) && guess > 0 && q.answer > 0) {
    const ratio = Math.max(guess / q.answer, q.answer / guess);
    const raw = Math.max(0, 1 - Math.log10(ratio));
    score = Math.round(200 * Math.pow(raw, 1.35));

    if (ratio <= 1.05) tier = "bullseye";
    else if (ratio <= 1.25) tier = "close";
    else if (ratio <= 2.0) tier = "warm";
  }

  return res.status(200).json({
    actual: q.answer,
    score,
    tier,
    fun_fact: q.funFact ?? null,
  });
}