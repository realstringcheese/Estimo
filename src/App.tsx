import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import confetti from "canvas-confetti";
import {
  Volume2,
  VolumeX,
  Share2,
  Check,
  ArrowRight,
  Trophy,
  Sparkles,
  Zap,
  Infinity as InfinityIcon,
  Calendar,
} from "lucide-react";
import { createClient } from "@supabase/supabase-js";
import { NumInput } from "./components/NumInput";
import { playRevealSound, playTone } from "./lib/sound";

const SECONDS_PER_ROUND = 15;
const GAME_NAME = "Estimo";
const ALLOW_REPLAY = true; // Set to false before public launch!

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const supabase =
  supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;

type Tier = "bullseye" | "close" | "warm" | "cool" | "far";
type GameMode = "daily" | "freeplay";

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

interface RoundPalette {
  name: string;
  hex: string;
  hex2: string;
  promptText: string;
  cardClass: string;
  pillClass: string;
  btnClass: string;
}

const ROUND_PALETTES: RoundPalette[] = [
  {
    name: "Cyan",
    hex: "#22d3ee",
    hex2: "#3b82f6",
    promptText: "text-cyan-50",
    cardClass: "border-cyan-400/40 bg-cyan-950/35",
    pillClass: "bg-cyan-400/15 text-cyan-300 border-cyan-400/35",
    btnClass: "bg-cyan-400 hover:bg-cyan-300 text-slate-950",
  },
  {
    name: "Violet",
    hex: "#a78bfa",
    hex2: "#ec4899",
    promptText: "text-violet-50",
    cardClass: "border-violet-400/40 bg-violet-950/35",
    pillClass: "bg-violet-400/15 text-violet-300 border-violet-400/35",
    btnClass: "bg-violet-400 hover:bg-violet-300 text-slate-950",
  },
  {
    name: "Coral",
    hex: "#fb7185",
    hex2: "#f97316",
    promptText: "text-rose-50",
    cardClass: "border-rose-400/40 bg-rose-950/35",
    pillClass: "bg-rose-400/15 text-rose-300 border-rose-400/35",
    btnClass: "bg-rose-400 hover:bg-rose-300 text-slate-950",
  },
  {
    name: "Amber",
    hex: "#fbbf24",
    hex2: "#f59e0b",
    promptText: "text-amber-50",
    cardClass: "border-amber-400/40 bg-amber-950/35",
    pillClass: "bg-amber-400/15 text-amber-300 border-amber-400/35",
    btnClass: "bg-amber-400 hover:bg-amber-300 text-slate-950",
  },
  {
    name: "Emerald",
    hex: "#34d399",
    hex2: "#14b8a6",
    promptText: "text-emerald-50",
    cardClass: "border-emerald-400/40 bg-emerald-950/35",
    pillClass: "bg-emerald-400/15 text-emerald-300 border-emerald-400/35",
    btnClass: "bg-emerald-400 hover:bg-emerald-300 text-slate-950",
  },
  {
    name: "Fuchsia",
    hex: "#e879f9",
    hex2: "#8b5cf6",
    promptText: "text-fuchsia-50",
    cardClass: "border-fuchsia-400/40 bg-fuchsia-950/35",
    pillClass: "bg-fuchsia-400/15 text-fuchsia-300 border-fuchsia-400/35",
    btnClass: "bg-fuchsia-400 hover:bg-fuchsia-300 text-slate-950",
  },
  {
    name: "Sky",
    hex: "#38bdf8",
    hex2: "#6366f1",
    promptText: "text-sky-50",
    cardClass: "border-sky-400/40 bg-sky-950/35",
    pillClass: "bg-sky-400/15 text-sky-300 border-sky-400/35",
    btnClass: "bg-sky-400 hover:bg-sky-300 text-slate-950",
  },
  {
    name: "Lime",
    hex: "#a3e635",
    hex2: "#10b981",
    promptText: "text-lime-50",
    cardClass: "border-lime-400/40 bg-lime-950/35",
    pillClass: "bg-lime-400/15 text-lime-300 border-lime-400/35",
    btnClass: "bg-lime-400 hover:bg-lime-300 text-slate-950",
  },
];

const TIER_META: Record<
  Tier,
  { label: string; badge: string; dotColor: string }
> = {
  bullseye: {
    label: "BULLSEYE",
    badge: "bg-emerald-400/20 text-emerald-300 border-emerald-400/50",
    dotColor: "#34d399",
  },
  close: {
    label: "GREAT GUESS",
    badge: "bg-green-400/20 text-green-300 border-green-400/45",
    dotColor: "#4ade80",
  },
  warm: {
    label: "SOLID",
    badge: "bg-amber-400/20 text-amber-300 border-amber-400/45",
    dotColor: "#fbbf24",
  },
  cool: {
    label: "A BIT OFF",
    badge: "bg-orange-400/20 text-orange-300 border-orange-400/45",
    dotColor: "#fb923c",
  },
  far: {
    label: "WAY OFF",
    badge: "bg-rose-500/20 text-rose-300 border-rose-500/45",
    dotColor: "#f43f5e",
  },
};

const BG_SYMBOLS = ["42", "%", "100", "×", "250k", "∞", "7", "#", "99%", "1M", "+", "0.5"];

function getPlayerId() {
  let id = localStorage.getItem("estimo_player_id");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("estimo_player_id", id);
  }
  return id;
}

function getSeenFreeplayIds(): number[] {
  try {
    const raw = localStorage.getItem("estimo_freeplay_seen");
    return raw ? (JSON.parse(raw) as number[]) : [];
  } catch {
    return [];
  }
}

function saveSeenFreeplayIds(ids: number[]) {
  localStorage.setItem("estimo_freeplay_seen", JSON.stringify(ids));
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function Odometer({ value, duration = 650 }: { value: number; duration?: number }) {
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

function ScoreMeter({
  score,
  max,
  label = "Accuracy Meter",
  heightClass = "h-6",
}: {
  score: number;
  max: number;
  label?: string;
  heightClass?: string;
}) {
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    let raf = 0;
    const duration = 1100;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setCurrent(Math.round(score * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [score]);

  const pct = max > 0 ? Math.min(100, (current / max) * 100) : 0;
  const ratio = pct / 100;

  const hue =
    ratio < 0.5
      ? Math.round(2 + (ratio / 0.5) * 43)
      : Math.round(45 + ((ratio - 0.5) / 0.5) * 101);

  const barColor = `hsl(${hue}, 90%, 54%)`;
  const barGlow = `hsl(${hue}, 95%, 64%)`;

  return (
    <div className="w-full space-y-2.5">
      <div className="flex items-end justify-between">
        <span className="text-sm font-extrabold uppercase tracking-wider text-slate-300">
          {label}
        </span>
        <span className="text-3xl font-black tabular-nums" style={{ color: barGlow }}>
          {current.toLocaleString("en-US")}
          <span className="text-base font-bold text-slate-400">
            {" "}
            / {max.toLocaleString("en-US")}
          </span>
        </span>
      </div>

      <div
        className={`relative w-full overflow-hidden rounded-full border border-white/15 bg-slate-950/90 p-1 ${heightClass}`}
      >
        <div className="pointer-events-none absolute inset-y-0 left-1/4 w-px bg-white/10" />
        <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-white/10" />
        <div className="pointer-events-none absolute inset-y-0 left-3/4 w-px bg-white/10" />

        <div
          className="relative h-full rounded-full transition-none"
          style={{
            width: `${pct}%`,
            background: `linear-gradient(90deg, hsl(${Math.max(0, hue - 28)}, 88%, 48%), ${barColor})`,
            boxShadow: `0 0 18px ${barColor}99`,
          }}
        >
          {pct > 3 && (
            <div className="absolute right-0 top-1/2 h-3.5 w-3.5 -translate-y-1/2 translate-x-1/2 rounded-full bg-white shadow-[0_0_12px_#fff]" />
          )}
        </div>
      </div>

      <div className="flex justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
        <span>Cold</span>
        <span>Solid</span>
        <span>Locked In</span>
      </div>
    </div>
  );
}

function BackgroundLayer({ accent1, accent2 }: { accent1: string; accent2: string }) {
  const floaters = useMemo(
    () =>
      BG_SYMBOLS.map((sym, idx) => ({
        sym,
        left: `${6 + ((idx * 17) % 86)}%`,
        delay: idx * 0.9,
        duration: 14 + (idx % 5) * 3,
        size: idx % 3 === 0 ? "text-3xl" : "text-xl",
      })),
    []
  );

  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden bg-[#070918]">
      <div
        className="absolute inset-0 opacity-25"
        style={{
          backgroundImage:
            "radial-gradient(rgba(255,255,255,0.16) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      />

      <motion.div
        animate={{
          x: [0, 50, -30, 0],
          y: [0, -40, 30, 0],
          scale: [1, 1.15, 0.95, 1],
          backgroundColor: accent1,
        }}
        transition={{
          x: { duration: 16, repeat: Infinity, ease: "easeInOut" },
          y: { duration: 19, repeat: Infinity, ease: "easeInOut" },
          scale: { duration: 14, repeat: Infinity, ease: "easeInOut" },
          backgroundColor: { duration: 0.8 },
        }}
        className="absolute -left-28 -top-28 h-96 w-96 rounded-full opacity-25 blur-[110px]"
      />
      <motion.div
        animate={{
          x: [0, -60, 35, 0],
          y: [0, 45, -25, 0],
          scale: [1, 0.9, 1.18, 1],
          backgroundColor: accent2,
        }}
        transition={{
          x: { duration: 18, repeat: Infinity, ease: "easeInOut" },
          y: { duration: 15, repeat: Infinity, ease: "easeInOut" },
          scale: { duration: 17, repeat: Infinity, ease: "easeInOut" },
          backgroundColor: { duration: 0.8 },
        }}
        className="absolute -bottom-32 -right-24 h-[28rem] w-[28rem] rounded-full opacity-25 blur-[120px]"
      />

      {floaters.map((f, i) => (
        <motion.span
          key={i}
          initial={{ y: "110vh", opacity: 0 }}
          animate={{ y: "-15vh", opacity: [0, 0.14, 0.14, 0] }}
          transition={{
            duration: f.duration,
            delay: f.delay,
            repeat: Infinity,
            ease: "linear",
          }}
          style={{ left: f.left }}
          className={`absolute font-black tracking-tight text-white/40 select-none ${f.size}`}
        >
          {f.sym}
        </motion.span>
      ))}
    </div>
  );
}

export default function App() {
  const [mode, setMode] = useState<GameMode>("daily");
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [freeplayQuestions, setFreeplayQuestions] = useState<Question[]>([]);
  const [freeplayRunId, setFreeplayRunId] = useState(0);

  const [loading, setLoading] = useState(true);
  const [startingFreeplay, setStartingFreeplay] = useState(false);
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

  const activeQuestions =
    mode === "freeplay" ? freeplayQuestions : puzzle?.questions ?? [];

  const roundThemes = useMemo(
    () => shuffle(ROUND_PALETTES),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [puzzle?.puzzle_id, mode, freeplayRunId]
  );

  const activeTheme =
    phase === "start" || phase === "summary"
      ? mode === "freeplay"
        ? ROUND_PALETTES[1]
        : ROUND_PALETTES[4]
      : roundThemes[roundIdx % roundThemes.length];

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
    if (phase !== "playing" || activeQuestions.length === 0) return;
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
  }, [phase, roundIdx, mode, freeplayRunId]);

  async function startFreeplay() {
    if (startingFreeplay) return;
    setStartingFreeplay(true);
    try {
      const currentSeen = getSeenFreeplayIds();
      const resp = await fetch("/api/freeplay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seenIds: currentSeen }),
      });
      if (!resp.ok) {
        setStartingFreeplay(false);
        return;
      }
      const data = (await resp.json()) as {
        resetPool: boolean;
        questions: Question[];
      };

      const newIds = data.questions.map((q) => q.id);
      const updatedSeen = data.resetPool
        ? newIds
        : Array.from(new Set([...currentSeen, ...newIds]));

      saveSeenFreeplayIds(updatedSeen);
      setFreeplayQuestions(data.questions);
      setFreeplayRunId((r) => r + 1);
      setMode("freeplay");
      setResults([]);
      setStats(null);
      setDigits("");
      setRoundIdx(0);
      setPhase("playing");
    } finally {
      setStartingFreeplay(false);
    }
  }

  function switchToDaily() {
    setMode("daily");
    setDigits("");
    setRoundIdx(0);
    if (puzzle) {
      const saved = localStorage.getItem(`estimo_done_${puzzle.puzzle_date}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        setResults(parsed.results);
        setStats(parsed.stats);
        setPhase("summary");
        return;
      }
    }
    setResults([]);
    setStats(null);
    setPhase("start");
  }

  async function handleSubmitGuess(timedOut = false) {
    const q = activeQuestions[roundIdx];
    if (!q || lockedRef.current) return;
    lockedRef.current = true;
    setSubmitting(true);

    const rawDigits = timedOut ? digitsRef.current : digits;
    const guessNum = rawDigits ? Number(rawDigits) : 0;

    if (!muted) playTone(520, 0.06, "triangle", 0.08);

    try {
      const resp = await fetch("/api/guess", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          puzzleDate: puzzle?.puzzle_date,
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

      if (!muted) {
        playRevealSound(res.tier === "cool" ? "warm" : res.tier);
      }
      if (res.tier === "bullseye" || res.score >= 180) {
        confetti({
          particleCount: res.tier === "bullseye" ? 75 : 40,
          spread: 70,
          origin: { y: 0.65 },
        });
      }
    } catch {
      setSubmitting(false);
      lockedRef.current = false;
    }
  }

  async function handleNextRound() {
    if (roundIdx + 1 < activeQuestions.length) {
      setDigits("");
      setRoundIdx((i) => i + 1);
      setPhase("playing");
    } else {
      const roundScores = results.map((r) => r.score);
      const localTotal = roundScores.reduce((a, b) => a + b, 0);
      let data: FinalStats | null = null;

      if (mode === "daily" && puzzle && supabase) {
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
          // Fallback below
        }
      }

      const finalStats: FinalStats = data ?? {
        total_score: localTotal,
        global_avg: 0,
        total_players: 1,
        percentile: 100,
      };

      setStats(finalStats);
      setPhase("summary");

      if (mode === "daily" && puzzle) {
        localStorage.setItem(
          `estimo_done_${puzzle.puzzle_date}`,
          JSON.stringify({ results, stats: finalStats })
        );
      }

      if (finalStats.total_score >= 750) {
        confetti({ particleCount: 100, spread: 85, origin: { y: 0.55 } });
      }
    }
  }

  function copyShare() {
    if (!stats) return;
    const roundList = results.map((r) => r.score).join(" · ");
    const tag =
      mode === "freeplay" ? "Freeplay" : `#${puzzle?.puzzle_number ?? 1}`;
    const text = `${GAME_NAME} ${tag} — ${stats.total_score} / 1,000\n${roundList}`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleReplayDaily() {
    if (!puzzle) return;
    localStorage.removeItem(`estimo_done_${puzzle.puzzle_date}`);
    setResults([]);
    setStats(null);
    setDigits("");
    setRoundIdx(0);
    setPhase("playing");
  }

  if (loading) {
    return (
      <div className="relative flex min-h-screen items-center justify-center bg-[#070918] text-slate-300">
        <BackgroundLayer accent1="#22d3ee" accent2="#a78bfa" />
        <motion.div
          animate={{ opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 1.4, repeat: Infinity }}
          className="relative z-10 text-base font-bold uppercase tracking-widest"
        >
          Loading Challenge...
        </motion.div>
      </div>
    );
  }

  if (loadError || !puzzle || puzzle.questions.length === 0) {
    return (
      <div className="relative flex min-h-screen items-center justify-center bg-[#070918] px-4 text-center text-base text-slate-300">
        <BackgroundLayer accent1="#fb7185" accent2="#a78bfa" />
        <div className="relative z-10 rounded-2xl border border-white/10 bg-slate-900/80 p-6 backdrop-blur-xl">
          {loadError ?? "No puzzle found in api/_puzzles.js."}
        </div>
      </div>
    );
  }

  const currentQuestion = activeQuestions[roundIdx];
  const latestResult = results[results.length - 1];
  const timerPct = (timeLeft / SECONDS_PER_ROUND) * 100;

  return (
    <div className="relative min-h-screen overflow-hidden text-white">
      <BackgroundLayer accent1={activeTheme.hex} accent2={activeTheme.hex2} />

      <div className="relative z-10 mx-auto flex min-h-screen max-w-xl flex-col px-4 py-6">
        {/* Header */}
        <header className="flex items-center justify-between border-b border-white/10 pb-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="bg-gradient-to-r from-white to-slate-300 bg-clip-text text-2xl font-black tracking-tight text-transparent sm:text-3xl">
                {GAME_NAME}
              </h1>
              <span
                className={`rounded-lg border px-2.5 py-0.5 text-sm font-extrabold ${activeTheme.pillClass}`}
              >
                {mode === "freeplay" ? "Freeplay" : `#${puzzle.puzzle_number}`}
              </span>
            </div>
            <p className="mt-0.5 text-sm font-medium text-slate-400">
              {mode === "freeplay"
                ? "Random Shuffle"
                : puzzle.theme ?? "Daily Challenge"}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex rounded-xl border border-white/10 bg-slate-900/70 p-1 text-sm font-bold backdrop-blur-md">
              <button
                onClick={switchToDaily}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                  mode === "daily"
                    ? "bg-white text-slate-950"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <Calendar size={14} /> Daily
              </button>
              <button
                onClick={startFreeplay}
                disabled={startingFreeplay}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                  mode === "freeplay"
                    ? "bg-violet-400 text-slate-950"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <InfinityIcon size={15} /> Freeplay
              </button>
            </div>

            <button
              onClick={() => setMuted((m) => !m)}
              className="rounded-xl border border-white/10 bg-slate-900/70 p-2.5 text-slate-300 backdrop-blur-md transition hover:border-white/25 hover:text-white"
              aria-label="Toggle sound"
            >
              {muted ? <VolumeX size={19} /> : <Volume2 size={19} />}
            </button>
          </div>
        </header>

        {/* Round Dots */}
        {phase !== "start" && activeQuestions.length > 0 && (
          <div className="mt-4 flex items-center justify-center gap-2.5">
            {activeQuestions.map((q, idx) => {
              const done = results[idx];
              const isCurrent = phase === "playing" && idx === roundIdx;
              return (
                <motion.div
                  key={`${mode}-${q.id}`}
                  animate={{ scale: isCurrent ? [1, 1.3, 1] : 1 }}
                  transition={{
                    duration: 1.2,
                    repeat: isCurrent ? Infinity : 0,
                  }}
                  style={{
                    backgroundColor: done
                      ? TIER_META[done.tier].dotColor
                      : isCurrent
                      ? activeTheme.hex
                      : "rgba(255,255,255,0.18)",
                    boxShadow: isCurrent ? `0 0 12px ${activeTheme.hex}` : "none",
                  }}
                  className="h-3 w-3 rounded-full"
                />
              );
            })}
          </div>
        )}

        {/* Main Content */}
        <main className="flex flex-1 flex-col justify-center py-6">
          <AnimatePresence mode="wait">
            {phase === "start" && (
              <motion.div
                key="start"
                initial={{ opacity: 0, y: 20, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -20, scale: 0.96 }}
                transition={{ type: "spring", stiffness: 240, damping: 20 }}
                className="rounded-3xl border border-white/15 bg-slate-900/65 p-8 text-center shadow-2xl backdrop-blur-2xl"
              >
                <div className="mx-auto inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/15 px-3.5 py-1 text-sm font-extrabold uppercase tracking-widest text-emerald-300">
                  <Zap size={14} /> Daily Challenge
                </div>
                <h2 className="mt-4 text-3xl font-black tracking-tight text-white sm:text-4xl">
                  5 Prompts.{" "}
                  <span className="bg-gradient-to-r from-emerald-300 to-cyan-300 bg-clip-text text-transparent">
                    15s Each.
                  </span>
                </h2>
                <p className="mt-3 text-base leading-relaxed text-slate-300">
                  Lock in your closest estimate before time runs out. Score up to{" "}
                  <span className="font-bold text-white">200 pts</span> each round
                  to chase{" "}
                  <span className="font-bold text-emerald-300">1,000</span>.
                </p>

                <div className="mt-7 space-y-3">
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setPhase("playing")}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 py-4 text-lg font-black text-slate-950 shadow-lg shadow-emerald-500/25 transition"
                  >
                    <Sparkles size={19} /> Play Daily #{puzzle.puzzle_number}
                  </motion.button>

                  <motion.button
                    whileHover={{ scale: 1.015 }}
                    whileTap={{ scale: 0.96 }}
                    disabled={startingFreeplay}
                    onClick={startFreeplay}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl border border-violet-400/35 bg-violet-500/15 py-4 text-base font-extrabold text-violet-100 transition hover:bg-violet-500/25"
                  >
                    <InfinityIcon size={18} />
                    {startingFreeplay ? "Shuffling Questions..." : "Play Freeplay"}
                  </motion.button>
                </div>
              </motion.div>
            )}

            {phase === "playing" && currentQuestion && (
              <motion.div
                key={`q-${mode}-${freeplayRunId}-${currentQuestion.id}`}
                initial={{ opacity: 0, x: 30, scale: 0.95 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -30, scale: 0.95 }}
                transition={{ type: "spring", stiffness: 280, damping: 24 }}
                className="space-y-5"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm font-extrabold uppercase tracking-wider">
                    <span
                      className={`rounded-full border px-3 py-0.5 ${activeTheme.pillClass}`}
                    >
                      Prompt {roundIdx + 1} of {activeQuestions.length}
                    </span>
                    <motion.span
                      animate={
                        timeLeft <= 3 ? { scale: [1, 1.15, 1] } : { scale: 1 }
                      }
                      transition={{
                        duration: 0.4,
                        repeat: timeLeft <= 3 ? Infinity : 0,
                      }}
                      className={`text-base font-black tabular-nums ${
                        timeLeft <= 3
                          ? "text-rose-400"
                          : timeLeft <= 6
                          ? "text-amber-300"
                          : "text-white"
                      }`}
                    >
                      {timeLeft.toFixed(1)}s
                    </motion.span>
                  </div>

                  <div className="h-3.5 w-full overflow-hidden rounded-full border border-white/10 bg-slate-950/80 p-0.5">
                    <div
                      className="h-full rounded-full transition-all duration-100"
                      style={{
                        width: `${timerPct}%`,
                        backgroundColor:
                          timeLeft <= 3
                            ? "#f43f5e"
                            : timeLeft <= 6
                            ? "#fbbf24"
                            : activeTheme.hex,
                        boxShadow:
                          timeLeft <= 3
                            ? "0 0 14px #f43f5e"
                            : `0 0 12px ${activeTheme.hex}aa`,
                      }}
                    />
                  </div>
                </div>

                {/* Colored Prompt Box with BIG Unit Badge Underneath */}
                <motion.div
                  animate={
                    timeLeft <= 3 ? { x: [-1.5, 1.5, -1.5, 0] } : { x: 0 }
                  }
                  transition={{
                    duration: 0.25,
                    repeat: timeLeft <= 3 ? Infinity : 0,
                  }}
                  style={{
                    boxShadow: `0 18px 50px -18px ${activeTheme.hex}55`,
                  }}
                  className={`rounded-3xl border-2 p-7 text-center backdrop-blur-2xl ${activeTheme.cardClass}`}
                >
                  <h2
                    className={`text-2xl font-extrabold leading-snug sm:text-3xl ${activeTheme.promptText}`}
                  >
                    {currentQuestion.prompt}
                  </h2>

                  {currentQuestion.unit && (
                    <div className="mt-5 flex justify-center">
                      <span
                        style={{
                          borderColor: `${activeTheme.hex}66`,
                          color: activeTheme.hex,
                        }}
                        className="rounded-xl border-2 bg-slate-950/65 px-4 py-1.5 text-base font-black uppercase tracking-widest sm:text-lg"
                      >
                        Answer in {currentQuestion.unit}
                      </span>
                    </div>
                  )}
                </motion.div>

                <NumInput
                  digits={digits}
                  onChangeDigits={setDigits}
                  accentHex={activeTheme.hex}
                  onSubmit={() => handleSubmitGuess(false)}
                />

                <motion.button
                  whileHover={{ scale: 1.015 }}
                  whileTap={{ scale: 0.96 }}
                  disabled={!digits || submitting}
                  onClick={() => handleSubmitGuess(false)}
                  className={`w-full rounded-2xl py-4 text-lg font-black shadow-lg transition disabled:cursor-not-allowed disabled:opacity-40 ${activeTheme.btnClass}`}
                >
                  {submitting ? "Locking in..." : "Lock Guess"}
                </motion.button>
              </motion.div>
            )}

            {phase === "reveal" && latestResult && (
              <motion.div
                key={`r-${mode}-${freeplayRunId}-${latestResult.questionId}`}
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: -20 }}
                transition={{ type: "spring", stiffness: 260, damping: 20 }}
                className="space-y-5 rounded-3xl border border-white/15 bg-slate-900/75 p-7 text-center shadow-2xl backdrop-blur-2xl"
              >
                <motion.span
                  initial={{ scale: 0.6, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.1, type: "spring", stiffness: 340 }}
                  className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-black tracking-wider ${TIER_META[latestResult.tier].badge}`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{
                      backgroundColor: TIER_META[latestResult.tier].dotColor,
                      boxShadow: `0 0 8px ${TIER_META[latestResult.tier].dotColor}`,
                    }}
                  />
                  {TIER_META[latestResult.tier].label}
                </motion.span>

                <div>
                  <p className="text-sm font-bold uppercase tracking-widest text-slate-400">
                    Actual Answer
                  </p>
                  <p className="mt-1 text-4xl font-black tracking-tight text-white sm:text-5xl">
                    <Odometer value={latestResult.actual} />
                  </p>
                  <p className="mt-2 text-base font-semibold text-slate-300">
                    {latestResult.unit} · You guessed{" "}
                    <span className="font-black text-white">
                      {latestResult.guess > 0
                        ? latestResult.guess.toLocaleString("en-US")
                        : "Time out"}
                    </span>
                  </p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-4">
                  <ScoreMeter score={latestResult.score} max={200} />
                </div>

                {latestResult.funFact && (
                  <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.45 }}
                    className="text-sm leading-relaxed text-slate-300 sm:text-base"
                  >
                    {latestResult.funFact}
                  </motion.p>
                )}

                <motion.button
                  whileHover={{ scale: 1.015 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={handleNextRound}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white py-4 text-lg font-black text-slate-950 shadow-lg transition hover:bg-slate-200"
                >
                  {roundIdx + 1 < activeQuestions.length ? (
                    <>
                      Next Prompt <ArrowRight size={20} />
                    </>
                  ) : (
                    <>
                      See Final Score <Trophy size={20} />
                    </>
                  )}
                </motion.button>
              </motion.div>
            )}

            {phase === "summary" && stats && (
              <motion.div
                key={`summary-${mode}-${freeplayRunId}`}
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: "spring", stiffness: 240, damping: 22 }}
                className="space-y-5 rounded-3xl border border-white/15 bg-slate-900/75 p-7 shadow-2xl backdrop-blur-2xl"
              >
                <div className="text-center">
                  <p className="text-sm font-extrabold uppercase tracking-widest text-emerald-400">
                    {mode === "freeplay" ? "Freeplay Complete" : "Daily Run Complete"}
                  </p>
                  <p className="mt-1 text-base font-medium text-slate-300">
                    {mode === "daily" && stats.global_avg > 0
                      ? `You beat ${stats.percentile}% of players today (Avg: ${stats.global_avg.toLocaleString("en-US")})`
                      : "Share your card or jump into another round!"}
                  </p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-slate-950/65 p-4">
                  <ScoreMeter
                    score={stats.total_score}
                    max={1000}
                    label="Total Score"
                    heightClass="h-6"
                  />
                </div>

                <div className="space-y-2.5">
                  {results.map((r, i) => (
                    <motion.div
                      key={r.questionId}
                      initial={{ opacity: 0, x: -16 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.15 + i * 0.08 }}
                      className="flex items-center justify-between gap-3 rounded-xl border border-white/5 bg-slate-950/60 px-4 py-3 text-base"
                    >
                      <span className="flex items-center gap-2.5 truncate text-slate-200">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{
                            backgroundColor: TIER_META[r.tier].dotColor,
                            boxShadow: `0 0 8px ${TIER_META[r.tier].dotColor}`,
                          }}
                        />
                        <span className="font-bold text-slate-500">#{i + 1}</span>
                        <span className="truncate">{r.prompt}</span>
                      </span>
                      <span className="shrink-0 font-black text-white tabular-nums">
                        {r.score}
                      </span>
                    </motion.div>
                  ))}
                </div>

                <div className="space-y-2.5">
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={copyShare}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 py-4 text-lg font-black text-slate-950 shadow-lg shadow-emerald-500/20 transition"
                  >
                    {copied ? (
                      <>
                        <Check size={20} /> Copied Share Card!
                      </>
                    ) : (
                      <>
                        <Share2 size={20} /> Share Result
                      </>
                    )}
                  </motion.button>

                  {mode === "freeplay" ? (
                    <motion.button
                      whileHover={{ scale: 1.015 }}
                      whileTap={{ scale: 0.96 }}
                      disabled={startingFreeplay}
                      onClick={startFreeplay}
                      className="flex w-full items-center justify-center gap-2 rounded-2xl border border-violet-400/35 bg-violet-500/20 py-4 text-base font-extrabold text-violet-100 transition hover:bg-violet-500/30"
                    >
                      <InfinityIcon size={18} />
                      {startingFreeplay ? "Loading Next 5..." : "Play 5 More"}
                    </motion.button>
                  ) : (
                    <>
                      <button
                        onClick={startFreeplay}
                        disabled={startingFreeplay}
                        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-violet-400/30 bg-violet-500/15 py-3.5 text-base font-extrabold text-violet-200 transition hover:bg-violet-500/25"
                      >
                        <InfinityIcon size={18} /> Try Freeplay
                      </button>

                      {ALLOW_REPLAY && (
                        <button
                          onClick={handleReplayDaily}
                          className="w-full rounded-2xl border border-white/15 bg-white/5 py-3 text-sm font-bold text-slate-300 transition hover:bg-white/10 hover:text-white"
                        >
                          ↻ Replay Daily (Test Mode)
                        </button>
                      )}
                    </>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}