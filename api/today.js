import { PUZZLES } from "./_puzzles.js";

export default function handler(req, res) {
  const today = new Date().toISOString().slice(0, 10);

  const pastOrToday = PUZZLES.filter((p) => p.date <= today).sort((a, b) =>
    b.date.localeCompare(a.date)
  );
  const puzzle = pastOrToday[0] ?? PUZZLES[0];

  if (!puzzle) {
    return res.status(404).json({ error: "No puzzles found in api/_puzzles.js" });
  }

  return res.status(200).json({
    puzzle_id: puzzle.number,
    puzzle_number: puzzle.number,
    puzzle_date: puzzle.date,
    theme: puzzle.theme ?? null,
    questions: puzzle.questions.map((q, idx) => ({
      id: idx,
      round_index: idx + 1,
      topic: q.topic ?? "General",
      prompt: q.prompt,
      unit: q.unit,
    })),
  });
}