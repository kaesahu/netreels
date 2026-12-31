import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { Play, RotateCcw } from 'lucide-react';
import { VIDEO_IDS, type AudioMode, type LearningShort } from '../data/types';

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement | string,
        config: Record<string, unknown>
      ) => YTPlayerInstance;
      PlayerState: {
        UNSTARTED: number;
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
        BUFFERING: number;
        CUED: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface YTPlayerInstance {
  loadVideoById: (opts: { videoId: string; startSeconds?: number; endSeconds?: number }) => void;
  cueVideoById: (opts: { videoId: string; startSeconds?: number; endSeconds?: number }) => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  mute: () => void;
  unMute: () => void;
  isMuted: () => boolean;
  setPlaybackRate: (rate: number) => void;
  getCurrentTime: () => number;
  getPlayerState: () => number;
  destroy: () => void;
}

let ytApiPromise: Promise<void> | null = null;
function loadYouTubeAPI(): Promise<void> {
  if (window.YT?.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;
  ytApiPromise = new Promise((resolve) => {
    const existingCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      existingCallback?.();
      resolve();
    };
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    tag.async = true;
    document.head.appendChild(tag);
  });
  return ytApiPromise;
}

export type VideoFitMode = 'fill' | 'fit';

export interface YouTubeSegmentPlayerHandle {
  seekToGlobal: (globalSec: number) => void;
  seekLocal: (localSec: number) => void;
  replay: () => void;
  togglePlay: () => void;
  toggleMute: () => boolean;
  pause: () => void;
  play: () => void;
  nudge: (deltaSec: number) => void;
  primeGesturePlay: (startSec: number) => void;
}

interface Props {
  short: LearningShort;
  audioMode: AudioMode;
  playbackRate: number;
  autoLoop: boolean;
  fitMode: VideoFitMode;
  hideIframe?: boolean;
  onTimeUpdate: (globalSec: number, localSec: number) => void;
  onPlayStateChange: (isPlaying: boolean) => void;
  onSegmentEnd: () => void;
  onDoubleTap?: () => void;
}

export const YouTubeSegmentPlayer = forwardRef<YouTubeSegmentPlayerHandle, Props>(
  function YouTubeSegmentPlayer(
    {
      short,
      audioMode,
      playbackRate,
      autoLoop,
      fitMode,
      hideIframe = false,
      onTimeUpdate,
      onPlayStateChange,
      onSegmentEnd,
      onDoubleTap,
    },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const playerRef = useRef<YTPlayerInstance | null>(null);
    const readyRef = useRef(false);
    const endedForShortRef = useRef<number | null>(null);
    const currentVideoIdRef = useRef<string>(VIDEO_IDS[audioMode]);
    const shortRef = useRef(short);
    const autoLoopRef = useRef(autoLoop);
    const onTimeUpdateRef = useRef(onTimeUpdate);
    const onPlayStateChangeRef = useRef(onPlayStateChange);
    const onSegmentEndRef = useRef(onSegmentEnd);
    const lastTapRef = useRef<{ time: number; zone: 'left' | 'center' | 'right' }>({
      time: 0,
      zone: 'center',
    });
    const singleTapTimerRef = useRef<number | null>(null);

    const [isReady, setIsReady] = useState(false);
    const [isPlaying, setIsPlaying] = useState(false);
    const [hasUserInteracted, setHasUserInteracted] = useState(false);
    const [segmentFinished, setSegmentFinished] = useState(false);
    const [skipToast, setSkipToast] = useState<string | null>(null);

    shortRef.current = short;
    autoLoopRef.current = autoLoop;
    onTimeUpdateRef.current = onTimeUpdate;
    onPlayStateChangeRef.current = onPlayStateChange;
    onSegmentEndRef.current = onSegmentEnd;

    const flashToast = (label: string) => {
      setSkipToast(label);
      window.setTimeout(() => setSkipToast(null), 550);
    };

    const doNudge = (deltaSec: number) => {
      if (!readyRef.current || !playerRef.current) return;
      const s = shortRef.current;
      const now = playerRef.current.getCurrentTime();
      const target = Math.max(s.startSec, Math.min(s.endSec - 0.5, now + deltaSec));
      endedForShortRef.current = null;
      setSegmentFinished(false);
      playerRef.current.seekTo(target, true);
      onTimeUpdateRef.current(target, target - s.startSec);
      flashToast(deltaSec > 0 ? `+${deltaSec}s` : `${deltaSec}s`);
    };

    useImperativeHandle(ref, () => ({
      seekToGlobal(globalSec: number) {
        const s = shortRef.current;
        const clamped = Math.max(s.startSec, Math.min(s.endSec - 0.5, globalSec));
        endedForShortRef.current = null;
        setSegmentFinished(false);
        if (readyRef.current && playerRef.current) {
          playerRef.current.seekTo(clamped, true);
          playerRef.current.playVideo();
          setHasUserInteracted(true);
        }
        onTimeUpdateRef.current(clamped, clamped - s.startSec);
      },
      seekLocal(localSec: number) {
        const s = shortRef.current;
        const clamped = Math.max(s.startSec, Math.min(s.endSec - 0.5, s.startSec + localSec));
        endedForShortRef.current = null;
        setSegmentFinished(false);
        if (readyRef.current && playerRef.current) {
          playerRef.current.seekTo(clamped, true);
          if (hasUserInteracted) playerRef.current.playVideo();
        }
        onTimeUpdateRef.current(clamped, clamped - s.startSec);
      },
      replay() {
        const s = shortRef.current;
        endedForShortRef.current = null;
        setSegmentFinished(false);
        if (readyRef.current && playerRef.current) {
          playerRef.current.seekTo(s.startSec, true);
          playerRef.current.playVideo();
          setHasUserInteracted(true);
        }
        onTimeUpdateRef.current(s.startSec, 0);
      },
      togglePlay() {
        if (!readyRef.current || !playerRef.current) return;
        setHasUserInteracted(true);
        const st = playerRef.current.getPlayerState();
        if (st === window.YT?.PlayerState.PLAYING) {
          playerRef.current.pauseVideo();
        } else {
          if (segmentFinished) {
            endedForShortRef.current = null;
            setSegmentFinished(false);
            playerRef.current.seekTo(shortRef.current.startSec, true);
          }
          playerRef.current.playVideo();
        }
      },
      toggleMute() {
        if (!readyRef.current || !playerRef.current) return false;
        if (playerRef.current.isMuted()) {
          playerRef.current.unMute();
          return false;
        }
        playerRef.current.mute();
        return true;
      },
      pause() {
        if (readyRef.current && playerRef.current) {
          playerRef.current.pauseVideo();
        }
      },
      play() {
        if (readyRef.current && playerRef.current) {
          setHasUserInteracted(true);
          if (segmentFinished) {
            endedForShortRef.current = null;
            setSegmentFinished(false);
            playerRef.current.seekTo(shortRef.current.startSec, true);
          }
          playerRef.current.playVideo();
        }
      },
      nudge(deltaSec: number) {
        doNudge(deltaSec);
      },
      primeGesturePlay(startSec: number) {
        if (!readyRef.current || !playerRef.current || !hasUserInteracted) return;
        endedForShortRef.current = null;
        setSegmentFinished(false);
        playerRef.current.seekTo(startSec, true);
        playerRef.current.playVideo();
      },
    }));

    // Mount single persistent YT player once
    useEffect(() => {
      let disposed = false;

      loadYouTubeAPI().then(() => {
        if (disposed || !containerRef.current || !window.YT?.Player) return;
        const mountNode = document.createElement('div');
        mountNode.className = 'w-full h-full';
        containerRef.current.innerHTML = '';
        containerRef.current.appendChild(mountNode);

        playerRef.current = new window.YT.Player(mountNode, {
          videoId: VIDEO_IDS[audioMode],
          width: '100%',
          height: '100%',
          playerVars: {
            start: shortRef.current.startSec,
            autoplay: 0,
            controls: 0,
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
            fs: 0,
            iv_load_policy: 3,
            cc_load_policy: 0,
            disablekb: 1,
          },
          events: {
            onReady: () => {
              if (disposed) return;
              readyRef.current = true;
              setIsReady(true);
              try {
                playerRef.current?.setPlaybackRate(playbackRate);
              } catch {
                // ignore
              }
            },
            onStateChange: (ev: { data: number }) => {
              if (disposed || !window.YT) return;
              const playing = ev.data === window.YT.PlayerState.PLAYING;
              setIsPlaying(playing);
              onPlayStateChangeRef.current(playing);
              if (playing) {
                setHasUserInteracted(true);
                setSegmentFinished(false);
              }
            },
          },
        });
      });

      return () => {
        disposed = true;
        readyRef.current = false;
        if (singleTapTimerRef.current) window.clearTimeout(singleTapTimerRef.current);
        try {
          playerRef.current?.destroy();
        } catch {
          // ignore
        }
        playerRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Switch video ID when audioMode toggles (SFX vs No-SFX)
    useEffect(() => {
      const targetId = VIDEO_IDS[audioMode];
      if (!readyRef.current || !playerRef.current) return;
      if (currentVideoIdRef.current === targetId) return;
      currentVideoIdRef.current = targetId;
      const now = playerRef.current.getCurrentTime();
      const s = shortRef.current;
      const resumeAt = now >= s.startSec && now < s.endSec ? now : s.startSec;
      endedForShortRef.current = null;
      playerRef.current.loadVideoById({ videoId: targetId, startSeconds: resumeAt });
      try {
        playerRef.current.setPlaybackRate(playbackRate);
      } catch {
        // ignore
      }
    }, [audioMode, playbackRate]);

    // Seek instantly when active short changes
    useEffect(() => {
      endedForShortRef.current = null;
      setSegmentFinished(false);
      onTimeUpdateRef.current(short.startSec, 0);

      if (!readyRef.current || !playerRef.current) return;
      playerRef.current.seekTo(short.startSec, true);
      if (hasUserInteracted) {
        playerRef.current.playVideo();
      }
      try {
        playerRef.current.setPlaybackRate(playbackRate);
      } catch {
        // ignore
      }
    }, [short.id, short.startSec, hasUserInteracted, playbackRate]);

    // Update playback rate
    useEffect(() => {
      if (!readyRef.current || !playerRef.current) return;
      try {
        playerRef.current.setPlaybackRate(playbackRate);
      } catch {
        // ignore
      }
    }, [playbackRate]);

    // Monitor currentTime to enforce segment boundaries smoothly
    useEffect(() => {
      const id = window.setInterval(() => {
        if (!readyRef.current || !playerRef.current) return;
        const st = playerRef.current.getPlayerState();
        if (st !== window.YT?.PlayerState.PLAYING) return;

        const s = shortRef.current;
        const t = playerRef.current.getCurrentTime();
        const local = Math.max(0, Math.min(s.endSec - s.startSec, t - s.startSec));
        onTimeUpdateRef.current(t, local);

        if (t >= s.endSec - 0.3) {
          if (autoLoopRef.current) {
            playerRef.current.seekTo(s.startSec, true);
            onTimeUpdateRef.current(s.startSec, 0);
          } else if (endedForShortRef.current !== s.id) {
            endedForShortRef.current = s.id;
            playerRef.current.pauseVideo();
            setSegmentFinished(true);
            setIsPlaying(false);
            onPlayStateChangeRef.current(false);
            onSegmentEndRef.current();
          }
        }
      }, 180);

      return () => window.clearInterval(id);
    }, []);

    const handleSurfaceClick = (e: React.MouseEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const relX = (e.clientX - rect.left) / rect.width;
      const zone: 'left' | 'center' | 'right' =
        relX < 0.25 ? 'left' : relX > 0.75 ? 'right' : 'center';

      const now = Date.now();
      const isDoubleTap =
        now - lastTapRef.current.time < 280 && lastTapRef.current.zone === zone;

      if (isDoubleTap) {
        if (singleTapTimerRef.current) {
          window.clearTimeout(singleTapTimerRef.current);
          singleTapTimerRef.current = null;
        }
        lastTapRef.current = { time: 0, zone: 'center' };
        if (zone === 'left' && hasUserInteracted) {
          doNudge(-5);
        } else if (zone === 'right' && hasUserInteracted) {
          doNudge(5);
        } else {
          onDoubleTap?.();
        }
        return;
      }

      lastTapRef.current = { time: now, zone };

      if (!hasUserInteracted || !isPlaying) {
        if (!readyRef.current || !playerRef.current) return;
        setHasUserInteracted(true);
        if (segmentFinished) {
          endedForShortRef.current = null;
          setSegmentFinished(false);
          playerRef.current.seekTo(short.startSec, true);
        }
        playerRef.current.playVideo();
        return;
      }

      if (singleTapTimerRef.current) window.clearTimeout(singleTapTimerRef.current);
      singleTapTimerRef.current = window.setTimeout(() => {
        singleTapTimerRef.current = null;
        if (!readyRef.current || !playerRef.current) return;
        if (playerRef.current.getPlayerState() === window.YT?.PlayerState.PLAYING) {
          playerRef.current.pauseVideo();
        }
      }, 220);
    };

    const iframeHidden = hideIframe || !hasUserInteracted;
    const posterSrc = `https://i.ytimg.com/vi/${VIDEO_IDS[audioMode]}/hqdefault.jpg`;

    return (
      <div className="relative w-full h-full bg-black overflow-hidden select-none">
        {/* Ambient blurred backdrop when in Fit (16:9) mode so there are no harsh black bars */}
        {fitMode === 'fit' && (
          <img
            src={posterSrc}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover blur-2xl scale-125 opacity-35 pointer-events-none"
          />
        )}

        {/* Video Frame Container:
            - 'fit' (default): 100% uncropped 16:9 frame — full width in portrait (above caption/rail), full height in landscape!
            - 'fill': Optional 9:16 vertical zoom-fill */}
        <div
          className={
            fitMode === 'fill'
              ? 'absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-full aspect-video min-w-full'
              : 'absolute inset-0 flex items-center justify-center pb-28 sm:pb-24 landscape:pb-0'
          }
        >
          <div
            className={
              fitMode === 'fill'
                ? 'w-full h-full relative'
                : 'relative w-full max-h-full aspect-video shadow-2xl'
            }
          >
            {/* Persistent YouTube IFrame — display:none while poster/scroll/drawer covers it */}
            <div
              ref={containerRef}
              className={`w-full h-full pointer-events-none [&>iframe]:w-full [&>iframe]:h-full [&>iframe]:block [&>iframe]:border-0 ${
                iframeHidden ? 'hidden' : 'block'
              }`}
            />

            {/* Crisp poster shown before playback or while covered */}
            {iframeHidden && (
              <img
                src={posterSrc}
                alt={short.title}
                className="w-full h-full object-contain bg-black brightness-95 pointer-events-none"
              />
            )}
          </div>
        </div>

        {/* Full-screen Reels tap target (tap to play/pause, double-tap left/right ±5s, center Got It) */}
        <div
          onClick={handleSurfaceClick}
          className={`absolute inset-0 cursor-pointer flex items-center justify-center ${
            fitMode === 'fit' ? 'pb-28 sm:pb-24 landscape:pb-0' : ''
          }`}
        >
          {skipToast && (
            <div className="px-4 py-2 rounded-full bg-black/75 border border-white/20 text-sm font-mono font-bold text-white shadow-xl animate-heart-pop">
              {skipToast}
            </div>
          )}

          {!skipToast && (!isPlaying || !isReady) && (
            <div className="w-16 h-16 rounded-full bg-black/55 backdrop-blur-md border border-white/25 flex items-center justify-center shadow-2xl transition-transform active:scale-95">
              {segmentFinished ? (
                <RotateCcw className="w-7 h-7 text-amber-400" />
              ) : (
                <Play className="w-7 h-7 text-white fill-white ml-1" />
              )}
            </div>
          )}
        </div>
      </div>
    );
  }
);
