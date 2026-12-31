import { useCallback, useEffect, useState } from 'react';
import type { AudioMode, EndBehavior } from '../data/types';

export interface LearningState {
  activeShortId: number;
  watchedIds: number[];
  understoodIds: number[];
  savedIds: number[];
  quizAnswers: Record<number, number>;
  notes: Record<number, string>;
  audioMode: AudioMode;
  endBehavior: EndBehavior;
  playbackRate: number;
  streakDays: number;
  lastStudyDate: string | null;
}

const STORAGE_KEY = 'netreels_state_v1';

const DEFAULT_STATE: LearningState = {
  activeShortId: 1,
  watchedIds: [],
  understoodIds: [],
  savedIds: [],
  quizAnswers: {},
  notes: {},
  audioMode: 'original',
  endBehavior: 'pause-quiz',
  playbackRate: 1,
  streakDays: 1,
  lastStudyDate: null,
};

function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function loadInitialState(): LearningState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATE, lastStudyDate: getTodayKey() };
    const parsed = JSON.parse(raw) as Partial<LearningState>;
    const today = getTodayKey();
    let streakDays = parsed.streakDays ?? 1;
    if (parsed.lastStudyDate && parsed.lastStudyDate !== today) {
      const prev = new Date(parsed.lastStudyDate);
      const now = new Date(today);
      const diffDays = Math.round((now.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays === 1) streakDays += 1;
      else if (diffDays > 1) streakDays = 1;
    }
    return {
      ...DEFAULT_STATE,
      ...parsed,
      streakDays,
      lastStudyDate: today,
    };
  } catch {
    return { ...DEFAULT_STATE, lastStudyDate: getTodayKey() };
  }
}

export function useLearningState() {
  const [state, setState] = useState<LearningState>(loadInitialState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const setActiveShortId = useCallback((id: number) => {
    setState((prev) => ({ ...prev, activeShortId: Math.max(1, Math.min(65, id)) }));
  }, []);

  const markWatched = useCallback((id: number) => {
    setState((prev) => {
      if (prev.watchedIds.includes(id)) return prev;
      return { ...prev, watchedIds: [...prev.watchedIds, id] };
    });
  }, []);

  const toggleUnderstood = useCallback((id: number) => {
    setState((prev) => {
      const exists = prev.understoodIds.includes(id);
      return {
        ...prev,
        understoodIds: exists
          ? prev.understoodIds.filter((x) => x !== id)
          : [...prev.understoodIds, id],
        watchedIds: prev.watchedIds.includes(id) ? prev.watchedIds : [...prev.watchedIds, id],
      };
    });
  }, []);

  const markUnderstood = useCallback((id: number) => {
    setState((prev) => {
      if (prev.understoodIds.includes(id)) return prev;
      return {
        ...prev,
        understoodIds: [...prev.understoodIds, id],
        watchedIds: prev.watchedIds.includes(id) ? prev.watchedIds : [...prev.watchedIds, id],
      };
    });
  }, []);

  const toggleSaved = useCallback((id: number) => {
    setState((prev) => {
      const exists = prev.savedIds.includes(id);
      return {
        ...prev,
        savedIds: exists ? prev.savedIds.filter((x) => x !== id) : [...prev.savedIds, id],
      };
    });
  }, []);

  const setQuizAnswer = useCallback((shortId: number, optionIndex: number, isCorrect: boolean) => {
    setState((prev) => {
      const understoodIds =
        isCorrect && !prev.understoodIds.includes(shortId)
          ? [...prev.understoodIds, shortId]
          : prev.understoodIds;
      const watchedIds = prev.watchedIds.includes(shortId)
        ? prev.watchedIds
        : [...prev.watchedIds, shortId];
      return {
        ...prev,
        quizAnswers: { ...prev.quizAnswers, [shortId]: optionIndex },
        understoodIds,
        watchedIds,
      };
    });
  }, []);

  const setNote = useCallback((shortId: number, text: string) => {
    setState((prev) => ({
      ...prev,
      notes: { ...prev.notes, [shortId]: text },
    }));
  }, []);

  const setAudioMode = useCallback((audioMode: AudioMode) => {
    setState((prev) => ({ ...prev, audioMode }));
  }, []);

  const setEndBehavior = useCallback((endBehavior: EndBehavior) => {
    setState((prev) => ({ ...prev, endBehavior }));
  }, []);

  const setPlaybackRate = useCallback((playbackRate: number) => {
    setState((prev) => ({ ...prev, playbackRate }));
  }, []);

  const resetProgress = useCallback(() => {
    setState({
      ...DEFAULT_STATE,
      lastStudyDate: getTodayKey(),
    });
  }, []);

  const importState = useCallback((rawJson: string): boolean => {
    try {
      const parsed = JSON.parse(rawJson) as Partial<LearningState>;
      if (typeof parsed !== 'object' || !parsed) return false;
      setState((prev) => ({
        ...prev,
        ...parsed,
        lastStudyDate: getTodayKey(),
      }));
      return true;
    } catch {
      return false;
    }
  }, []);

  return {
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
  };
}
