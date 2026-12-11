import { useEffect, useRef } from "react";

interface NumInputProps {
  digits: string;
  onChangeDigits: (digits: string) => void;
  unit: string;
  onSubmit: () => void;
}

export function NumInput({ digits, onChangeDigits, unit, onSubmit }: NumInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const formatted = digits ? Number(digits).toLocaleString("en-US") : "";

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const clean = e.target.value.replace(/\D/g, "").slice(0, 13);
    // Strip leading zeros unless it's just "0"
    const normalized = clean.replace(/^0+(?=\d)/, "");
    onChangeDigits(normalized);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" && digits.length > 0) {
      e.preventDefault();
      onSubmit();
    }
  }

  return (
    <div className="w-full">
      <div className="relative flex items-center rounded-2xl border-2 border-zinc-700 bg-zinc-900/90 px-4 py-4 transition-colors focus-within:border-emerald-400">
        <input
          ref={inputRef}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="0"
          value={formatted}
          onChange={handleChange}
          onKeyDown={haimport { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";

interface NumInputProps {
  digits: string;
  onChangeDigits: (digits: string) => void;
  unit: string;
  accentHex: string;
  onSubmit: () => void;
}

export function NumInput({
  digits,
  onChangeDigits,
  unit,
  accentHex,
  onSubmit,
}: NumInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);
  const [pulseKey, setPulseKey] = useState(0);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const formatted = digits ? Number(digits).toLocaleString("en-US") : "";

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const clean = e.target.value.replace(/\D/g, "").slice(0, 13);
    const normalized = clean.replace(/^0+(?=\d)/, "");
    onChangeDigits(normalized);
    setPulseKey((k) => k + 1);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" && digits.length > 0) {
      e.preventDefault();
      onSubmit();
    }
  }

  return (
    <div className="w-full">
      <motion.div
        key={pulseKey}
        initial={{ scale: 1.015 }}
        animate={{ scale: 1 }}
        transition={{ duration: 0.12 }}
        style={{
          borderColor: focused ? accentHex : "rgba(255,255,255,0.14)",
          boxShadow: focused
            ? `0 0 28px -6px ${accentHex}66, inset 0 1px 0 rgba(255,255,255,0.1)`
            : "inset 0 1px 0 rgba(255,255,255,0.06)",
        }}
        className="relative flex items-center rounded-2xl border-2 bg-slate-950/70 px-4 py-4 backdrop-blur-xl transition-colors"
      >
        <input
          ref={inputRef}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="0"
          value={formatted}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          className="w-full bg-transparent text-center text-3xl font-black tracking-tight text-white outline-none placeholder:text-slate-600 sm:text-4xl"
        />
      </motion.div>

      {unit && (
        <p className="mt-2.5 text-center text-xs font-bold uppercase tracking-widest text-slate-400">
          Unit:{" "}
          <span style={{ color: accentHex }} className="font-extrabold">
            {unit}
          </span>
        </p>
      )}
    </div>
  );
}ndleKeyDown}
          className="w-full bg-transparent text-center text-3xl font-bold tracking-tight text-white outline-none placeholder:text-zinc-600 sm:text-4xl"
        />
      </div>
      {unit && (
        <p className="mt-2 text-center text-xs font-semibold uppercase tracking-widest text-zinc-400">
          Unit: <span className="text-emerald-400">{unit}</span>
        </p>
      )}
    </div>
  );
}