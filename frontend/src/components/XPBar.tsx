export interface XPBarProps {
  value: number;
  max: number;
  level: number;
}

export function XPBar({ value, max, level }: XPBarProps) {
  const percent = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 100;

  return (
    <div className="w-full">
      <div className="mb-2 flex items-center justify-between text-[11px] font-semibold tracking-[0.08em] text-frost-100/60 uppercase">
        <span>Level {level}</span>
        <span>
          {value} / {max} XP
        </span>
      </div>
      <div
        className="relative h-2.5 overflow-hidden rounded-full border border-frost-400/10 bg-night-950/70 shadow-inner"
        role="progressbar"
        aria-label={`Level ${level} progress`}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-aurora-400 via-frost-400 to-ember-400 glow-aurora transition-all duration-500"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
