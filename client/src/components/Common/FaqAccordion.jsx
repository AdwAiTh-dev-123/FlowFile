import { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';

export default function FaqAccordion({
  items,
  defaultOpenId = null,
  expandAll = false,
  showCategoryBadge = true,
}) {
  const [openIds, setOpenIds] = useState(() =>
    defaultOpenId ? new Set([defaultOpenId]) : new Set()
  );

  useEffect(() => {
    if (expandAll) {
      setOpenIds(new Set(items.map((item) => item.id)));
    } else {
      setOpenIds(defaultOpenId ? new Set([defaultOpenId]) : new Set());
    }
  }, [expandAll, defaultOpenId, items]);

  const toggleItem = (id) => {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        if (!expandAll) next.clear();
        next.add(id);
      }
      return next;
    });
  };

  return (
    <div className="space-y-3.5">
      {items.map((item, idx) => {
        const isOpen = openIds.has(item.id);
        const paragraphs = Array.isArray(item.answer) ? item.answer : [item.answer];

        return (
          <div
            key={item.id}
            className={`rounded-2xl border transition-all duration-200 ${
              isOpen
                ? 'bg-[#131318] border-emerald-500/45 shadow-lg shadow-emerald-950/20'
                : 'bg-[#111115] border-zinc-800 hover:border-zinc-700'
            }`}
          >
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => toggleItem(item.id)}
              className="flex w-full items-start justify-between gap-4 px-5 py-5 sm:px-6 text-left focus:outline-none"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <span
                  className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-mono font-bold border transition-colors ${
                    isOpen
                      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                  }`}
                >
                  {String(idx + 1).padStart(2, '0')}
                </span>

                <div className="min-w-0 space-y-1.5">
                  {showCategoryBadge && (
                    <span className="inline-block rounded-md bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 text-xs font-medium text-emerald-300">
                      {item.category}
                    </span>
                  )}
                  <h3 className="text-base sm:text-lg font-semibold leading-snug text-white">
                    {item.question}
                  </h3>
                </div>
              </div>

              <span
                className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                  isOpen
                    ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                }`}
              >
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-200 ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </span>
            </button>

            {isOpen && (
              <div className="border-t border-zinc-800/80 px-5 py-4 sm:px-6 sm:py-5 pl-5 sm:pl-[4.125rem] space-y-3 text-sm sm:text-[15px] leading-7 text-zinc-300">
                {paragraphs.map((text, pIdx) => (
                  <p key={pIdx}>{text}</p>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
