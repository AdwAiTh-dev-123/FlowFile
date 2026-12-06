import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

export default function FaqAccordion({ items, defaultOpenId = null }) {
  const [openId, setOpenId] = useState(defaultOpenId);

  const toggleItem = (id) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="space-y-3">
      {items.map((item) => {
        const isOpen = openId === item.id;
        return (
          <div
            key={item.id}
            className={`rounded-2xl border transition-colors ${
              isOpen
                ? 'bg-[#111115] border-emerald-500/40'
                : 'bg-[#111115]/90 border-zinc-800 hover:border-zinc-700'
            }`}
          >
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => toggleItem(item.id)}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left focus:outline-none"
            >
              <div className="min-w-0 space-y-1">
                <span className="inline-block text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                  {item.category}
                </span>
                <h3 className="text-sm sm:text-base font-semibold text-white">
                  {item.question}
                </h3>
              </div>
              <ChevronDown
                className={`w-4 h-4 shrink-0 text-zinc-400 transition-transform duration-200 ${
                  isOpen ? 'rotate-180 text-emerald-400' : ''
                }`}
              />
            </button>

            {isOpen && (
              <div className="border-t border-zinc-800/80 px-5 py-4 text-xs sm:text-sm leading-relaxed text-zinc-300">
                {item.answer}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
