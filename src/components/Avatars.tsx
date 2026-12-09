const COLORS = ["#2b5a42", "#c8693f", "#55688a", "#9a7b2c", "#7a4f6b", "#3c7a74", "#8b5a3c", "#161614"];

function colorOf(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return COLORS[h % COLORS.length];
}

/** 이름 첫 글자 동그라미 */
export function Avatar({ name, size = 32, ring = "ring-paper" }: { name: string; size?: number; ring?: string }) {
  return (
    <span
      title={name}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ring-2 ${ring}`}
      style={{ width: size, height: size, backgroundColor: colorOf(name), fontSize: Math.round(size * 0.42) }}
    >
      {name.trim().slice(0, 1) || "?"}
    </span>
  );
}

/** 겹쳐 쌓은 아바타 묶음 */
export function AvatarStack({ names, size = 32, max = 5, ring = "ring-paper" }: { names: string[]; size?: number; max?: number; ring?: string }) {
  const shown = names.slice(0, max);
  const rest = names.length - shown.length;
  return (
    <span className="flex items-center">
      {shown.map((n, i) => (
        <span key={`${n}-${i}`} style={{ marginLeft: i === 0 ? 0 : -size * 0.28 }}>
          <Avatar name={n} size={size} ring={ring} />
        </span>
      ))}
      {rest > 0 && (
        <span className={`inline-flex items-center justify-center rounded-full bg-slate-200 font-semibold text-slate-600 ring-2 ${ring}`}
          style={{ width: size, height: size, marginLeft: -size * 0.28, fontSize: Math.round(size * 0.36) }}>
          +{rest}
        </span>
      )}
    </span>
  );
}
