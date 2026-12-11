import { FREEPLAY_QUESTIONS } from "./_freeplay.js";

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const seenIds = Array.isArray(req.body?.seenIds) ? req.body.seenIds : [];
  const seenSet = new Set(seenIds);

  const unseen = FREEPLAY_QUESTIONS.filter((q) => !seenSet.has(q.id));
  let picked = [];
  let resetPool = false;

  if (unseen.length >= 5) {
    picked = shuffle(unseen).slice(0, 5);
  } else {
    // Player finished the entire pool (or <5 remain): finish leftovers, reset pool, top up to 5
    resetPool = true;
    const leftover = shuffle(unseen);
    const leftoverIds = new Set(leftover.map((q) => q.id));
    const refill = shuffle(FREEPLAY_QUESTIONS.filter((q) => !leftoverIds.has(q.id))).slice(
      0,
      5 - leftover.length
    );
    picked = [...leftover, ...refill];
  }

  return res.status(200).json({
    resetPool,
    totalPool: FREEPLAY_QUESTIONS.length,
    questions: picked.map((q, idx) => ({
      id: q.id,
      round_index: idx + 1,
      prompt: q.prompt,
      unit: q.unit,
    })),
  });
}