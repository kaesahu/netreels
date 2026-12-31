export interface CheckQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface Chapter {
  id: number;
  slug: string;
  shortTitle: string;
  title: string;
  startSec: number;
  endSec: number;
  part: 'Inside One Machine' | 'Across the Internet' | 'Inside the Boxes' | 'The Server Side';
  accent: string; // Tailwind/hex accent color for ring & subtle ambient glow
  emoji: string;
  summary: string;
}

export interface LearningShort {
  id: number;
  chapterId: number;
  title: string;
  hook: string;
  startSec: number;
  endSec: number;
  mentalModel: string;
  keyPoints: string[];
  terms: string[];
  checkQuestion: CheckQuestion;
}

export interface TranscriptCue {
  sec: number;
  text: string;
}

export type EndBehavior = 'pause-quiz' | 'auto-next' | 'loop';
export type AudioMode = 'original' | 'no-sfx';

export const VIDEO_IDS: Record<AudioMode, string> = {
  original: 'zkECq8Cnlwo',
  'no-sfx': '3YuQSHRg9LU',
};

export const COURSE_META = {
  title: "Give Me 100 min, I'll Make Networking Click Forever",
  creator: 'Zachary Huang',
  totalDurationSec: 6718,
  sourceUrl: 'https://www.youtube.com/watch?v=zkECq8Cnlwo',
  noSfxUrl: 'https://youtu.be/3YuQSHRg9LU',
};
