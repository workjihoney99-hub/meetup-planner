const COLORS = ["#46705b", "#d6a95a", "#8a6420", "#5a8670", "#c56b4f", "#6b7f99", "#232120", "#9b6a8f"];

function colorOf(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return COLORS[h % COLORS.length];
}

/** 이름 첫 글자 동그라미 */
export function Avatar({ name, size = 36, ring = true }: { name: string; size?: number; ring?: boolean }) {
  return (
    <span
      title={name}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ${ring ? "ring-2 ring-paper" : ""}`}
      style={{ width: size, height: size, backgroundColor: colorOf(name), fontSize: Math.round(size * 0.4) }}
    >
      {name.trim().slice(0, 1) || "?"}
    </span>
  );
}

/** 겹쳐 쌓은 아바타 묶음 */
export function AvatarStack({ names, size = 36, max = 5 }: { names: string[]; size?: number; max?: number }) {
  const shown = names.slice(0, max);
  const rest = names.length - shown.length;
  return (
    <span className="flex items-center">
      {shown.map((n, i) => (
        <span key={`${n}-${i}`} style={{ marginLeft: i === 0 ? 0 : -size * 0.3 }}>
          <Avatar name={n} size={size} />
        </span>
      ))}
      {rest > 0 && (
        <span className="inline-flex items-center justify-center rounded-full bg-slate-200 font-semibold text-slate-700 ring-2 ring-paper"
          style={{ width: size, height: size, marginLeft: -size * 0.3, fontSize: Math.round(size * 0.35) }}>
          +{rest}
        </span>
      )}
    </span>
  );
}

/** 알약 버튼 안의 화살표 동그라미 */
export function Arrow({ dark = false }: { dark?: boolean }) {
  return (
    <span className={`flex h-7 w-7 items-center justify-center rounded-full ${dark ? "bg-ink text-white" : "bg-white text-ink"}`} aria-hidden>
      →
    </span>
  );
}
