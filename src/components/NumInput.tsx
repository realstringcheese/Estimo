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
          onKeyDown={handleKeyDown}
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