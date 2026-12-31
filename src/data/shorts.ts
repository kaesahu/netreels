import { CHAPTERS } from './chapters';
import { SHORTS_PART_1 } from './shortsPart1';
import { SHORTS_PART_2 } from './shortsPart2';
import type { Chapter, LearningShort } from './types';

export const SHORTS: LearningShort[] = [...SHORTS_PART_1, ...SHORTS_PART_2];

export const CHAPTER_MAP: Record<number, Chapter> = Object.fromEntries(
  CHAPTERS.map((c) => [c.id, c])
);

export function getShortById(id: number): LearningShort {
  return SHORTS.find((s) => s.id === id) ?? SHORTS[0];
}

export function getShortsForChapter(chapterId: number): LearningShort[] {
  return SHORTS.filter((s) => s.chapterId === chapterId);
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatTimestamp(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
