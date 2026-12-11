import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import confetti from "canvas-confetti";
import { Volume2, VolumeX, Share2, Check, ArrowRight, Trophy } from "lucide-react";
import { createClient } from "@supabase/supabase-js";
import { NumInput } from "./components/NumInput";
import { playRevealSound, playTone } from "./lib/sound";

const SECONDS_PER_ROUND = 15;
const GAME_NAME = "Estimo";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const supabase =
  supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;

type Tier = "bullseye" | "close" | "warm" | "far";

interface Question {
  id: number;
  round_index: number;
  prompt: string;
  unit: string;
}

interface Puzzle {
  puzzle_id: number;
  puzzle_number: number;
  puzzle_date: string;
  theme: string | null;
  questions: Question[];
}

interface RoundResult {
  questionId: number;
  prompt: string;
  unit: string;
  guess: number;
  actual: number;
  score: number;
  tier: Tier;
  funFact: string | null;
}

interface FinalStats {
  total_score: number;
  global_avg: number;
  total_players: number;
  percentile: number;
}

const TIER_META: Record<Tier, { label: string; emoji: string; badge: string }> = {
  bullseye: {
    label: "BULLSEYE!",
    emoji: "🎯",
    badge: "bg-amber-400/20 text-amber-300 border-amber-400/40",
  },
  close: {
    label: "CLOSE!",
    emoji: "🟢",
    badge: "bg-emerald-400/20 text-emerald-300 border-emerald-400/40",
  },
  warm: {
    label: "WARM",
    emoji: "🟡",
    badge: "bg-yellow-400/20 text-yellow-300 border-yellow-400/40",
  },
  far: {
    label: "WAY OFF",
    emoji: "🔴",
    badge: "bg-rose-500/20 text-rose-300 border-rose-500/40",
  },
};

function getPlayerId() {
  let id = localStorage.getItem("estimo_player_id");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("estimo_player_id", id);
  }
  return id;
}

function Odometer({ value, duration = 600 }: { value: number; duration?: number }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(value * eased));
      if (progress < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  return <>{display.toLocaleString("en-US")}</>;
}

export default function App() {
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [phase, setPhase] = useState<"start" | "playing" | "reveal" | "summary">("start");
  const [roundIdx, setRoundIdx] = useState(0);
  const [digits, setDigits] = useState("");
  const [timeLeft, setTimeLeft] = useState(SECONDS_PER_ROUND);
  const [results, setResults] = useState<RoundResult[]>([]);
  const [stats, setStats] = useState<FinalStats | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [muted, setMuted] = useState(false);
  const [copied, setCopied] = useState(false);

  const lockedRef = useRef(false);
  const digitsRef = useRef(digits);
  digitsRef.current = digits;

  useEffect(() => {
    async function load() {
      try {
        const resp = await fetch("/api/today");
        if (!resp.ok) {
          setLoadError(`Could not load puzzle (${resp.status}).`);
          setLoading(false);
          return;
        }
        const p = (await resp.json()) as Puzzle;
        setPuzzle(p);
        const saved = localStorage.getItem(`estimo_done_${p.puzzle_date}`);
        if (saved) {
          const parsed = JSON.parse(saved);
          setResults(parsed.results);
          setStats(parsed.stats);
          setPhase("summary");
        }
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : "Failed to load puzzle.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  useEffect(() => {
    if (phase !== "playing" || !puzzle) return;
    lockedRef.current = false;
    setTimeLeft(SECONDS_PER_ROUND);

    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        const next = Math.max(0, +(prev - 0.1).toFixed(1));
        if (!muted && (next === 3 || next === 2 || next === 1)) {
          playTone(660, 0.05, "sine", 0.06);
        }
        if (next <= 0) {
          clearInterval(interval);
          handleSubmitGuess(true);
        }
        return next;
      });
    }, 100);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, roundIdx]);

  async function handleSubmitGuess(timedOut = false) {
    if (!puzzle || lockedRef.current) return;
    lockedRef.current = true;
    setSubmitting(true);

    const q = puzzle.questions[roundIdx];
    const rawDigits = timedOut ? digitsRef.current : digits;
    const guessNum = rawDigits ? Number(rawDigits) : 0;

    if (!muted) playTone(520, 0.06, "triangle", 0.08);

    try {
      const resp = await fetch("/api/guess", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          puzzleDate: puzzle.puzzle_date,
          questionId: q.id,
          guess: guessNum,
        }),
      });

      setSubmitting(false);
      if (!resp.ok) {
        lockedRef.current = false;
        return;
      }

      const data = await resp.json();

      const res: RoundResult = {
        questionId: q.id,
        prompt: q.prompt,
        unit: q.unit,
        guess: guessNum,
        actual: data.actual,
        score: data.score,
        tier: data.tier,
        funFact: data.fun_fact,
      };

      setResults((prev) => [...prev, res]);
      setPhase("reveal");

      if (!muted) playRevealSound(res.tier);
      if (res.tier === "bullseye") {
        confetti({ particleCount: 55, spread: 60, origin: { y: 0.65 } });
      }
    } catch {
      setSubmitting(false);
      lockedRef.current = false;
    }
  }

  async function handleNextRound() {
    if (!puzzle) return;
    if (roundIdx + 1 < puzzle.questions.length) {
      setDigits("");
      setRoundIdx((i) => i + 1);
      setPhase("playing");
    } else {
      const roundScores = results.map((r) => r.score);
      let data: FinalStats | null = null;

      if (supabase) {
        try {
          const res = await supabase.rpc("finish_puzzle_by_date", {
            p_puzzle_date: puzzle.puzzle_date,
            p_player_id: getPlayerId(),
            p_round_scores: roundScores,
          });
          if (!res.error && res.data) {
            data = res.data as FinalStats;
          }
        } catch {
          // Fallback below if Supabase is unreachable
        }
      }

      const finalStats: FinalStats = data ?? {
        total_score: roundScores.reduce((a, b) => a + b, 0),
        global_avg: 0,
        total_players: 1,
        percentile: 100,
      };

      setStats(finalStats);
      setPhase("summary");

      localStorage.setItem(
        `estimo_done_${puzzle.puzzle_date}`,
        JSON.stringify({ results, stats: finalStats })
      );

      if (finalStats.total_score >= 800) {
        confetti({ particleCount: 90, spread: 80, origin: { y: 0.6 } });
      }
    }
  }

  function copyShare() {
    if (!puzzle || !stats) return;
    const emojis = results.map((r) => TIER_META[r.tier].emoji).join(" ");
    const text = `${GAME_NAME} #${puzzle.puzzle_number} — ${stats.total_score} / 1,000 ⚡\n${emojis}`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-zinc-400">
        Loading today&apos;s puzzle...
      </div>
    );
  }

  if (loadError || !puzzle || puzzle.questions.length === 0) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 text-center text-zinc-400">
        {loadError ?? "No puzzle found in api/_puzzles.js."}
      </div>
    );
  }

  const currentQuestion = puzzle.questions[roundIdx];
  const latestResult = results[results.length - 1];
  const timerPct = (timeLeft / SECONDS_PER_ROUND) * 100;

  return (
    <div className="mx-auto flex min-h-screen max-w-lg flex-col px-4 py-6">
      {/* Header */}
      <header className="flex items-center justify-between border-b border-zinc-800 pb-4">
        <div>
          <h1 className="text-xl font-black tracking-tight text-white">
            {GAME_NAME}
            <span className="ml-2 rounded-md bg-emerald-500/15 px-2 py-0.5 text-xs font-bold text-emerald-400">
              #{puzzle.puzzle_number}
            </span>
          </h1>
          {puzzle.theme && (
            <p className="text-xs text-zinc-400">Theme: {puzzle.theme}</p>
          )}
        </div>
        <button
          onClick={() => setMuted((m) => !m)}
          className="rounded-xl border border-zinc-800 bg-zinc-900 p-2 text-zinc-400 hover:text-white"
          aria-label="Toggle sound"
        >
          {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
      </header>

      {/* Main Content */}
      <main className="flex flex-1 flex-col justify-center py-6">
        <AnimatePresence mode="wait">
          {phase === "start" && (
            <motion.div
              key="start"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              className="rounded-3xl border border-zinc-800 bg-zinc-900/70 p-7 text-center shadow-2xl"
            >
              <p className="text-xs font-bold uppercase tracking-widest text-emerald-400">
                Daily Challenge
              </p>
              <h2 className="mt-2 text-3xl font-black text-white">
                5 Prompts. 15s Each.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-zinc-400">
                Type your closest number before the clock hits zero. Score up to{" "}
                <span className="font-semibold text-white">200 pts</span> per round
                for a <span className="font-semibold text-white">1,000 pt</span>{" "}
                daily total.
              </p>
              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={() => setPhase("playing")}
                className="mt-7 w-full rounded-2xl bg-emerald-400 py-4 text-base font-extrabold text-zinc-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-300"
              >
                Start Round 1
              </motion.button>
            </motion.div>
          )}

          {phase === "playing" && currentQuestion && (
            <motion.div
              key={`q-${currentQuestion.id}`}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 260, damping: 22 }}
              className="space-y-6"
            >
              {/* Round + Clock */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider">
                  <span className="text-zinc-400">
                    Round {roundIdx + 1} / {puzzle.questions.length}
                  </span>
                  <span
                    className={
                      timeLeft <= 3
                        ? "animate-pulse text-rose-400"
                        : timeLeft <= 6
                        ? "text-amber-400"
                        : "text-emerald-400"
                    }
                  >
                    {timeLeft.toFixed(1)}s
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className={`h-full transition-all duration-100 ${
                      timeLeft <= 3
                        ? "bg-rose-500"
                        : timeLeft <= 6
                        ? "bg-amber-400"
                        : "bg-emerald-400"
                    }`}
                    style={{ width: `${timerPct}%` }}
                  />
                </div>
              </div>

              {/* Prompt */}
              <div className="rounded-3xl border border-zinc-800 bg-zinc-900/70 p-6">
                <h2 className="text-center text-xl font-bold leading-snug text-white sm:text-2xl">
                  {currentQuestion.prompt}
                </h2>
              </div>

              {/* Auto-comma input */}
              <NumInput
                digits={digits}
                onChangeDigits={setDigits}
                unit={currentQuestion.unit}
                onSubmit={() => handleSubmitGuess(false)}
              />

              <motion.button
                whileTap={{ scale: 0.97 }}
                disabled={!digits || submitting}
                onClick={() => handleSubmitGuess(false)}
                className="w-full rounded-2xl bg-emerald-400 py-4 text-base font-extrabold text-zinc-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {submitting ? "Locking in..." : "Lock Guess"}
              </motion.button>
            </motion.div>
          )}

          {phase === "reveal" && latestResult && (
            <motion.div
              key={`r-${latestResult.questionId}`}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -18 }}
              transition={{ type: "spring", stiffness: 260, damping: 22 }}
              className="rounded-3xl border border-zinc-800 bg-zinc-900/80 p-6 text-center shadow-2xl"
            >
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-extrabold ${TIER_META[latestResult.tier].badge}`}
              >
                {TIER_META[latestResult.tier].emoji}{" "}
                {TIER_META[latestResult.tier].label}
              </span>

              <div className="mt-5">
                <p className="text-xs font-semibold uppercase tracking-widest text-zinc-500">
                  Actual Answer
                </p>
                <p className="mt-1 text-4xl font-black text-white">
                  <Odometer value={latestResult.actual} />
                </p>
                {latestResult.unit && (
                  <p className="text-xs text-zinc-400">{latestResult.unit}</p>
                )}
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 rounded-2xl bg-zinc-950/70 p-4">
                <div>
                  <p className="text-xs text-zinc-500">Your Guess</p>
                  <p className="mt-0.5 text-lg font-bold text-zinc-200">
                    {latestResult.guess > 0
                      ? latestResult.guess.toLocaleString("en-US")
                      : "Time out"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-zinc-500">Round Score</p>
                  <p className="mt-0.5 text-lg font-extrabold text-emerald-400">
                    +<Odometer value={latestResult.score} duration={500} /> / 200
                  </p>
                </div>
              </div>

              {latestResult.funFact && (
                <p className="mt-4 text-xs leading-relaxed text-zinc-400">
                  {latestResult.funFact}
                </p>
              )}

              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={handleNextRound}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-white py-4 text-base font-extrabold text-zinc-950 transition hover:bg-zinc-200"
              >
                {roundIdx + 1 < puzzle.questions.length ? (
                  <>
                    Next Round <ArrowRight size={18} />
                  </>
                ) : (
                  <>
                    See Final Score <Trophy size={18} />
                  </>
                )}
              </motion.button>
            </motion.div>
          )}

          {phase === "summary" && stats && (
            <motion.div
              key="summary"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="space-y-4 rounded-3xl border border-zinc-800 bg-zinc-900/80 p-6 shadow-2xl"
            >
              <div className="text-center">
                <p className="text-xs font-bold uppercase tracking-widest text-zinc-400">
                  Final Score
                </p>
                <p className="mt-1 text-5xl font-black text-white">
                  <Odometer value={stats.total_score} />
                  <span className="text-xl font-bold text-zinc-500"> / 1,000</span>
                </p>
                <p className="mt-2 text-sm font-semibold text-emerald-400">
                  {stats.global_avg > 0
                    ? `You beat ${stats.percentile}% of players today (Avg: ${stats.global_avg.toLocaleString("en-US")})`
                    : "Score locked in! Share with friends to compare."}
                </p>
              </div>

              <div className="space-y-2 pt-2">
                {results.map((r, i) => (
                  <div
                    key={r.questionId}
                    className="flex items-center justify-between rounded-xl bg-zinc-950/70 px-3.5 py-2.5 text-sm"
                  >
                    <span className="truncate pr-3 text-zinc-300">
                      {TIER_META[r.tier].emoji}{" "}
                      <span className="text-zinc-500">#{i + 1}</span> {r.prompt}
                    </span>
                    <span className="shrink-0 font-bold text-white">{r.score}</span>
                  </div>
                ))}
              </div>

              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={copyShare}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-400 py-4 text-base font-extrabold text-zinc-950 transition hover:bg-emerald-300"
              >
                {copied ? (
                  <>
                    <Check size={18} /> Copied Share Card!
                  </>
                ) : (
                  <>
                    <Share2 size={18} /> Share Result
                  </>
                )}
              </motion.button>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}