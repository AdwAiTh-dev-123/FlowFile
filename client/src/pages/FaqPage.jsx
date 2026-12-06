import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  HelpCircle,
  Search,
  CloudUpload,
  FolderOpen,
  Clock,
  ShieldCheck,
  HardDrive,
  ChevronsUpDown,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { FAQ_CATEGORIES, getFaqItems } from '../data/faq.js';
import FaqAccordion from '../components/Common/FaqAccordion.jsx';

export default function FaqPage() {
  const { uploadLimits } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [expandAll, setExpandAll] = useState(false);

  const allItems = useMemo(() => getFaqItems(uploadLimits), [uploadLimits]);

  const categoryCounts = useMemo(() => {
    const counts = { All: allItems.length };
    for (const item of allItems) {
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    return counts;
  }, [allItems]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allItems.filter((item) => {
      const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
      if (!matchesCategory) return false;
      if (!q) return true;
      const answerText = Array.isArray(item.answer) ? item.answer.join(' ') : item.answer;
      return (
        item.question.toLowerCase().includes(q) ||
        answerText.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [allItems, selectedCategory, query]);

  return (
    <div className="space-y-8 py-2 sm:py-4">
      {/* Hero Banner */}
      <header className="studio-grid rounded-3xl border border-zinc-800 bg-[#111115]/90 p-6 sm:p-8 space-y-5">
        <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/10 border border-emerald-500/25 px-3.5 py-1 text-xs font-medium text-emerald-300">
          <HelpCircle className="w-3.5 h-3.5" />
          <span>Help &amp; Documentation</span>
        </div>

        <div className="space-y-3">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
            Frequently Asked{' '}
            <span className="bg-gradient-to-r from-emerald-400 to-teal-300 bg-clip-text text-transparent">
              Questions
            </span>
          </h1>

          <p className="max-w-2xl text-sm sm:text-base text-zinc-300 leading-relaxed">
            Everything you need to know about guest sessions, upload limits, malware scanning,
            password protection, link expiration, and sharing files across devices.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 pt-1">
          <span className="inline-flex items-center gap-2 rounded-xl bg-zinc-950/80 border border-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-300">
            <Clock className="w-3.5 h-3.5 text-emerald-400" />
            7-day guest sessions
          </span>
          <span className="inline-flex items-center gap-2 rounded-xl bg-zinc-950/80 border border-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-300">
            <HardDrive className="w-3.5 h-3.5 text-emerald-400" />
            Up to {uploadLimits.maxFileSizeMb} MB per file
          </span>
          <span className="inline-flex items-center gap-2 rounded-xl bg-zinc-950/80 border border-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-300">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            Automatic security scan
          </span>
        </div>
      </header>

      {/* Search, Category Filter & Expand Toggle */}
      <div className="space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            {FAQ_CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors border ${
                    active
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-[#111115] border-zinc-800 text-zinc-300 hover:border-zinc-700 hover:text-white'
                  }`}
                >
                  <span>{category}</span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-xs font-mono ${
                      active ? 'bg-emerald-500/20 text-emerald-200' : 'bg-zinc-900 text-zinc-400'
                    }`}
                  >
                    {categoryCounts[category] || 0}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5">
            <div className="relative flex-1 sm:w-64">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search questions..."
                aria-label="Search FAQ"
                className="w-full rounded-xl bg-[#111115] border border-zinc-800 pl-10 pr-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            {filteredItems.length > 1 && (
              <button
                type="button"
                onClick={() => setExpandAll((v) => !v)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#111115] border border-zinc-800 px-3.5 py-2.5 text-sm font-medium text-zinc-300 hover:border-zinc-700 hover:text-white transition-colors"
              >
                <ChevronsUpDown className="w-4 h-4 text-emerald-400" />
                <span className="hidden sm:inline">{expandAll ? 'Collapse all' : 'Expand all'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* FAQ List */}
      {filteredItems.length > 0 ? (
        <FaqAccordion
          items={filteredItems}
          defaultOpenId={filteredItems[0].id}
          expandAll={expandAll}
        />
      ) : (
        <div className="rounded-2xl bg-[#111115] border border-zinc-800 p-10 text-center space-y-3">
          <p className="text-base font-semibold text-white">No matching questions found</p>
          <p className="text-sm text-zinc-400">
            Try clearing your search filter or selecting a different category.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSelectedCategory('All');
            }}
            className="mt-1 rounded-xl bg-zinc-900 border border-zinc-800 px-4 py-2 text-sm font-medium text-zinc-200 hover:border-emerald-500/40"
          >
            Reset filters
          </button>
        </div>
      )}

      {/* Bottom CTA */}
      <section className="rounded-2xl bg-[#111115] border border-zinc-800 p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-white">Ready to share a file?</h2>
          <p className="text-sm text-zinc-400">
            Start uploading immediately as a guest or manage your existing files and folders.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 transition-colors"
          >
            <CloudUpload className="w-4 h-4" />
            Upload Files
          </Link>
          <Link
            to="/myfiles"
            className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 border border-zinc-800 px-5 py-2.5 text-sm font-semibold text-zinc-200 hover:border-emerald-500/40 transition-colors"
          >
            <FolderOpen className="w-4 h-4 text-emerald-400" />
            File Manager
          </Link>
        </div>
      </section>
    </div>
  );
}
