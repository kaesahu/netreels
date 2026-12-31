import { useState } from 'react';
import { Clapperboard, Compass, Sparkles, User } from 'lucide-react';
import { CurriculumView } from './components/CurriculumView';
import { ProfileView } from './components/ProfileView';
import { QuizLabView } from './components/QuizLabView';
import { ReelsView } from './components/ReelsView';
import { SHORTS, getShortById } from './data/shorts';
import { useLearningState } from './hooks/useLearningState';

type NavTab = 'reels' | 'explore' | 'quiz' | 'profile';

export default function App() {
  const {
    state,
    setActiveShortId,
    markWatched,
    toggleUnderstood,
    markUnderstood,
    toggleSaved,
    setQuizAnswer,
    setNote,
    setAudioMode,
    setEndBehavior,
    setPlaybackRate,
    resetProgress,
    importState,
  } = useLearningState();

  const [navTab, setNavTab] = useState<NavTab>('reels');
  const [exploreQuery, setExploreQuery] = useState('');

  const activeShort = getShortById(state.activeShortId);
  const masteredPct = Math.round((state.understoodIds.length / SHORTS.length) * 100);

  const openShortInReels = (id: number) => {
    setActiveShortId(id);
    setNavTab('reels');
  };

  const handleSearchTerm = (term: string) => {
    setExploreQuery(term);
    setNavTab('explore');
  };

  return (
    <div className="h-[100dvh] w-full flex flex-col bg-black text-white overflow-hidden">
      {/* Hide top header on mobile Reels view so the Reel fills 100% of the phone screen like Instagram */}
      <header
        className={`safe-top border-b border-white/10 bg-black/95 backdrop-blur-md shrink-0 z-20 ${
          navTab === 'reels' ? 'hidden sm:block' : 'block'
        }`}
      >
        <div className="h-11 sm:h-12 px-3 sm:px-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setNavTab('reels')}
            className="flex items-center gap-2 focus:outline-none"
          >
            <span className="w-7 h-7 rounded-lg ig-ring-active flex items-center justify-center shadow-md">
              <Clapperboard className="w-4 h-4 text-white" />
            </span>
            <span className="font-extrabold tracking-tight text-base bg-gradient-to-r from-white via-amber-200 to-pink-300 bg-clip-text text-transparent">
              NetReels
            </span>
            <span className="hidden sm:inline-block text-[11px] text-zinc-500 font-medium border-l border-white/10 pl-2">
              Networking in 65 Shorts
            </span>
          </button>

          <button
            type="button"
            onClick={() => setNavTab('profile')}
            className="flex items-center gap-2 px-2.5 py-1 rounded-full bg-zinc-900 hover:bg-zinc-800 border border-white/10 transition"
            title="View mastery dashboard"
          >
            <div className="w-16 h-1.5 rounded-full bg-zinc-800 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${masteredPct}%`,
                  background:
                    masteredPct === 100
                      ? '#10b981'
                      : 'linear-gradient(90deg, #f59e0b, #ec4899, #8b5cf6)',
                }}
              />
            </div>
            <span className="font-mono text-[11px] font-bold text-zinc-200">
              {state.understoodIds.length}/65
            </span>
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 min-h-0 overflow-hidden">
        {navTab === 'reels' && (
          <ReelsView
            activeShort={activeShort}
            understoodIds={state.understoodIds}
            savedIds={state.savedIds}
            quizAnswers={state.quizAnswers}
            notes={state.notes}
            audioMode={state.audioMode}
            endBehavior={state.endBehavior}
            playbackRate={state.playbackRate}
            onSelectShort={setActiveShortId}
            onMarkWatched={markWatched}
            onToggleUnderstood={toggleUnderstood}
            onMarkUnderstood={markUnderstood}
            onToggleSaved={toggleSaved}
            onAnswerQuiz={setQuizAnswer}
            onNoteChange={setNote}
            onAudioModeChange={setAudioMode}
            onEndBehaviorChange={setEndBehavior}
            onPlaybackRateChange={setPlaybackRate}
            onSearchTerm={handleSearchTerm}
          />
        )}

        {navTab === 'explore' && (
          <CurriculumView
            activeShortId={state.activeShortId}
            understoodIds={state.understoodIds}
            savedIds={state.savedIds}
            quizAnswers={state.quizAnswers}
            initialQuery={exploreQuery}
            onClearInitialQuery={() => setExploreQuery('')}
            onOpenShort={openShortInReels}
          />
        )}

        {navTab === 'quiz' && (
          <QuizLabView
            quizAnswers={state.quizAnswers}
            savedIds={state.savedIds}
            onAnswerQuiz={setQuizAnswer}
            onWatchShort={openShortInReels}
          />
        )}

        {navTab === 'profile' && (
          <ProfileView
            state={state}
            onOpenShort={openShortInReels}
            onAudioModeChange={setAudioMode}
            onEndBehaviorChange={setEndBehavior}
            onResetProgress={resetProgress}
            onImportState={importState}
          />
        )}
      </main>

      {/* Minimal Instagram Bottom Navigation Bar */}
      <nav className="border-t border-white/10 bg-black safe-bottom shrink-0 z-20">
        <div className="max-w-md mx-auto grid grid-cols-4 h-12">
          <button
            type="button"
            onClick={() => setNavTab('reels')}
            aria-label="Reels"
            className={`flex flex-col items-center justify-center gap-0.5 transition ${
              navTab === 'reels' ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            <Clapperboard
              className={`w-5 h-5 ${navTab === 'reels' ? 'text-white' : ''}`}
            />
            <span className="text-[9.5px] font-medium">Reels</span>
          </button>

          <button
            type="button"
            onClick={() => setNavTab('explore')}
            aria-label="Explore"
            className={`flex flex-col items-center justify-center gap-0.5 transition ${
              navTab === 'explore' ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            <Compass className="w-5 h-5" />
            <span className="text-[9.5px] font-medium">Explore</span>
          </button>

          <button
            type="button"
            onClick={() => setNavTab('quiz')}
            aria-label="Quiz"
            className={`flex flex-col items-center justify-center gap-0.5 transition ${
              navTab === 'quiz' ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            <Sparkles className="w-5 h-5" />
            <span className="text-[9.5px] font-medium">Quiz</span>
          </button>

          <button
            type="button"
            onClick={() => setNavTab('profile')}
            aria-label="Progress"
            className={`flex flex-col items-center justify-center gap-0.5 transition ${
              navTab === 'profile' ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            <User className="w-5 h-5" />
            <span className="text-[9.5px] font-medium">Progress</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
