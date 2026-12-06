const PALETTE = ['#22c55e', '#3b82f6', '#a855f7', '#ec4899', '#f59e0b', '#06b6d4'];

function hashSeed(seed = 'flowfile') {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export default function Identicon({ seed = 'guest', size = 36 }) {
  const hash = hashSeed(seed);
  const fg = PALETTE[hash % PALETTE.length];
  const cells = [];

  for (let row = 0; row < 5; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      const bit = (hash >> ((row * 3 + col) % 24)) & 1;
      if (bit) {
        cells.push({ x: col, y: row });
        if (col !== 2) {
          cells.push({ x: 4 - col, y: row });
        }
      }
    }
  }

  return (
    <div
      style={{ width: size, height: size }}
      className="relative shrink-0 overflow-hidden rounded-full bg-[#162036] ring-1 ring-slate-400/20 flex items-center justify-center"
    >
      <svg viewBox="0 0 5 5" className="w-3/4 h-3/4" aria-hidden="true">
        {cells.map((c, idx) => (
          <rect key={idx} x={c.x} y={c.y} width="1" height="1" fill={fg} rx="0.15" />
        ))}
      </svg>
    </div>
  );
}
