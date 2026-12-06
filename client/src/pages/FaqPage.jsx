import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { HelpCircle, Search, CloudUpload, FolderOpen } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { FAQ_CATEGORIES, getFaqItems } from '../data/faq.js';
import FaqAccordion from '../components/Common/FaqAccordion.jsx';

export default function FaqPage() {
  const { uploadLimits } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [query, setQuery] = useState('');

  const allItems = useMemo(() => getFaqItems(uploadLimits), [uploadLimits]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allItems.filter((item) => {
      const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
      if (!matchesCategory) return false;
      if (!q) return true;
      return (
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [allItems, selectedCategory, query]);

  return (
    <div className="space-y-8 py-2 sm:py-4">
      <header className="space-y-4">
        <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/10 border border-emerald-500/25 px-3 py-1 text-xs font-medium text-emerald-300">
          <HelpCircle className="w-3.5 h-3.5" />
          <span>Help &amp; Documentation</span>
        </div>

        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
          Frequently Asked{' '}
          <span className="bg-gradient-to-r from-emerald-400 to-teal-300 bg-clip-text text-transparent">
            Questions
          </span>
        </h1>

        <p className="max-w-2xl text-sm text-zinc-400 leading-relaxed">
          Everything you need to know about guest sessions, upload limits, malware scanning,
          password protection, link expiration, and sharing files across devices.
        </p>
      </header>

      {/* Search & Category Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {FAQ_CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-colors border ${
                  active
                    ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                    : 'bg-[#111115] border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search questions..."
            aria-label="Search FAQ"
            className="w-full rounded-xl bg-[#111115] border border-zinc-800 pl-9 pr-3 py-2 text-xs text-zinc-200 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>
      </div>

      {filteredItems.length > 0 ? (
        <FaqAccordion items={filteredItems} defaultOpenId={filteredItems[0].id} />
      ) : (
        <div className="rounded-2xl bg-[#111115] border border-zinc-800 p-8 text-center space-y-3">
          <p className="text-sm font-medium text-white">No matching questions found</p>
          <p className="text-xs text-zinc-400">
            Try clearing your search filter or selecting a different category.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSelectedCategory('All');
            }}
            className="rounded-lg bg-zinc-900 border border-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-emerald-500/40"
          >
            Reset filters
          </button>
        </div>
      )}

      {/* Bottom CTA */}
      <section className="rounded-2xl bg-[#111115] border border-zinc-800 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-white">Ready to share a file?</h2>
          <p className="mt-1 text-xs text-zinc-400">
            Start uploading immediately as a guest or manage your existing files and folders.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors"
          >
            <CloudUpload className="w-3.5 h-3.5" />
            Upload Files
          </Link>
          <Link
            to="/myfiles"
            className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 border border-zinc-800 px-4 py-2.5 text-xs font-semibold text-zinc-200 hover:border-emerald-500/40 transition-colors"
          >
            <FolderOpen className="w-3.5 h-3.5 text-emerald-400" />
            File Manager
          </Link>
        </div>
      </section>
    </div>
  );
}
