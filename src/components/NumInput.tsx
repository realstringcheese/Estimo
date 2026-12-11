import { useEffect, useLayoutEffect, useRef, useState } from "react";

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
  const cursorDigitsRef = useRef<number | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const formatted = digits ? Number(digits).toLocaleString("en-US") : "";

  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el || cursorDigitsRef.current === null) return;

    const targetDigits = cursorDigitsRef.current;
    cursorDigitsRef.current = null;

    let count = 0;
    let newPos = 0;
    while (newPos < formatted.length && count < targetDigits) {
      if (/\d/.test(formatted[newPos])) count++;
      newPos++;
    }
    el.setSelectionRange(newPos, newPos);
  }, [formatted]);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value;
    const sel = e.target.selectionStart ?? raw.length;
    const digitsBefore = raw.slice(0, sel).replace(/\D/g, "").length;

    const clean = raw.replace(/\D/g, "").slice(0, 13);
    const normalized = clean.replace(/^0+(?=\d)/, "");

    cursorDigitsRef.current = Math.min(digitsBefore, normalized.length);
    onChangeDigits(normalized);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" && digits.length > 0) {
      e.preventDefault();
      onSubmit();
      return;
    }

    const el = inputRef.current;
    if (
      e.key === "Backspace" &&
      el &&
      el.selectionStart !== null &&
      el.selectionStart === el.selectionEnd &&
      el.selectionStart > 0 &&
      formatted[el.selectionStart - 1] === ","
    ) {
      e.preventDefault();
      const digitsBefore = formatted
        .slice(0, el.selectionStart)
        .replace(/\D/g, "").length;
      if (digitsBefore > 0) {
        const nextDigits =
          digits.slice(0, digitsBefore - 1) + digits.slice(digitsBefore);
        const normalized = nextDigits.replace(/^0+(?=\d)/, "");
        cursorDigitsRef.current = Math.max(0, digitsBefore - 1);
        onChangeDigits(normalized);
      }
    }
  }

  return (
    <div className="w-full">
      <div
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
      </div>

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
}