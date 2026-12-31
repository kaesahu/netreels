import { useMemo, useState } from 'react';
import {
  Bookmark,
  Brain,
  CheckCircle2,
  Play,
  Search,
  X,
} from 'lucide-react';
import { CHAPTERS } from '../data/chapters';
import { SHORTS, formatDuration, formatTimestamp } from '../data/shorts';
import { TRANSCRIPTS } from '../data/transcripts';

type FilterKind = 'all' | 'todo' | 'mastered' | 'saved';

interface Props {
  activeShortId: number;
  understoodIds: number[];
  savedIds: number[];
  quizAnswers: Record<number, number>;
  initialQuery: string;
  onClearInitialQuery: () => void;
  onOpenShort: (id: number) => void;
}

export function CurriculumView({
  activeShortId,
  understoodIds,
  savedIds,
  quizAnswers,
  initialQuery,
  onClearInitialQuery,
  onOpenShort,
}: Props) {
  const [query, setQuery] = useState(initialQuery);
  const [filter, setFilter] = useState<FilterKind>('all');

  const trimmed = query.trim().toLowerCase();

  const filteredShorts = useMemo(() => {
    return SHORTS.filter((s) => {
      if (filter === 'todo' && understoodIds.includes(s.id)) return false;
      if (filter === 'mastered' && !understoodIds.includes(s.id)) return false;
      if (filter === 'saved' && !savedIds.includes(s.id)) return false;

      if (!trimmed) return true;
      const inMeta =
        s.title.toLowerCase().includes(trimmed) ||
        s.hook.toLowerCase().includes(trimmed) ||
        s.mentalModel.toLowerCase().includes(trimmed) ||
        s.terms.some((t) => t.toLowerCase().includes(trimmed)) ||
        s.keyPoints.some((kp) => kp.toLowerCase().includes(trimmed));
      if (inMeta) return true;

      const cues = TRANSCRIPTS[s.id] ?? [];
      return cues.some((c) => c.text.toLowerCase().includes(trimmed));
    });
  }, [filter, savedIds, trimmed, understoodIds]);

  const groupedByChapter = useMemo(() => {
    return CHAPTERS.map((ch) => ({
      chapter: ch,
      shorts: filteredShorts.filter((s) => s.chapterId === ch.id),
    })).filter((g) => g.shorts.length > 0);
  }, [filteredShorts]);

  return (
    <div className="h-full overflow-y-auto bg-black px-3 sm:px-6 py-4">
      <div className="max-w-4xl mx-auto space-y-5 pb-8">
        {/* Header & Search */}
        <div className="space-y-3">
          <div>
            <h1 className="text-xl font-extrabold text-white">
              Complete Networking Map
            </h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              14 chapters · 65 contiguous shorts · 100% of the 1:51:58 video covered with zero gaps.
            </p>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (initialQuery) onClearInitialQuery();
              }}
              placeholder="Search any concept, port, tool, or spoken word (e.g. CIDR, 443, ARP, QUIC, Nginx)..."
              className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-zinc-900 border border-white/10 focus:border-amber-400/60 focus:outline-none text-base sm:text-sm text-white placeholder:text-zinc-500"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  onClearInitialQuery();
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Filter Chips */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {(
              [
                ['all', `All (${SHORTS.length})`],
                ['todo', `To Learn (${SHORTS.length - understoodIds.length})`],
                ['mastered', `Understood (${understoodIds.length})`],
                ['saved', `Saved (${savedIds.length})`],
              ] as [FilterKind, string][]
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilter(k)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 border transition ${
                  filter === k
                    ? 'bg-white text-black border-white'
                    : 'bg-zinc-900 text-zinc-300 border-white/10 hover:bg-zinc-800'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Chapters List */}
        {groupedByChapter.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-zinc-950 p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-zinc-200">
              No shorts match "{query}"
            </p>
            <p className="text-xs text-zinc-500">
              Try searching for terms like TCP, DNS, subnet, NAT, firewall, or CDN.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {groupedByChapter.map(({ chapter, shorts }) => {
              const allChShorts = SHORTS.filter((s) => s.chapterId === chapter.id);
              const chMastered = allChShorts.filter((s) =>
                understoodIds.includes(s.id)
              ).length;
              const pct = Math.round((chMastered / allChShorts.length) * 100);

              return (
                <section key={chapter.id} className="space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center text-lg border border-white/10 shrink-0"
                        style={{ backgroundColor: `${chapter.accent}20` }}
                      >
                        {chapter.emoji}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                            Ch {chapter.id} · {chapter.part}
                          </span>
                          <span className="text-[10px] font-mono text-zinc-500">
                            {formatTimestamp(chapter.startSec)}
                          </span>
                        </div>
                        <h2 className="text-sm sm:text-base font-bold text-white truncate">
                          {chapter.title}
                        </h2>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-xs font-mono font-bold text-zinc-200">
                        {chMastered}/{allChShorts.length}
                      </div>
                      <div className="w-16 h-1.5 bg-zinc-800 rounded-full overflow-hidden mt-1">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: pct === 100 ? '#10b981' : chapter.accent,
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {shorts.map((short) => {
                      const isActive = short.id === activeShortId;
                      const isMastered = understoodIds.includes(short.id);
                      const isSaved = savedIds.includes(short.id);
                      const isQuizzed =
                        quizAnswers[short.id] === short.checkQuestion.correctIndex;

                      return (
                        <button
                          key={short.id}
                          type="button"
                          onClick={() => onOpenShort(short.id)}
                          className={`text-left p-3.5 rounded-2xl border transition group flex flex-col justify-between gap-2 ${
                            isActive
                              ? 'bg-white/[0.08] border-amber-400/60'
                              : 'bg-zinc-950 border-white/10 hover:border-white/25 hover:bg-zinc-900/70'
                          }`}
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                <span className="px-1.5 py-0.5 rounded-md bg-white/10 font-mono text-[10px] font-bold text-zinc-200">
                                  #{short.id}
                                </span>
                                <span className="font-mono text-[10px] text-zinc-500">
                                  {formatDuration(short.endSec - short.startSec)}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                {isSaved && (
                                  <Bookmark className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                                )}
                                {isQuizzed && (
                                  <Brain className="w-3.5 h-3.5 text-violet-400" />
                                )}
                                {isMastered ? (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                                ) : (
                                  <Play className="w-3.5 h-3.5 text-zinc-500 group-hover:text-white transition" />
                                )}
                              </div>
                            </div>
                            <h3 className="text-sm font-bold text-white leading-snug group-hover:text-amber-300 transition">
                              {short.title}
                            </h3>
                            <p className="text-xs text-zinc-400 line-clamp-2 leading-relaxed">
                              {short.hook}
                            </p>
                          </div>

                          <div className="flex flex-wrap gap-1 pt-1">
                            {short.terms.slice(0, 3).map((t) => (
                              <span
                                key={t}
                                className="px-2 py-0.5 rounded-full bg-zinc-900 border border-white/5 text-[10px] text-zinc-400"
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
