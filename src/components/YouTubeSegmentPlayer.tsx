import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { Maximize2, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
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

export interface YouTubeSegmentPlayerHandle {
  seekToGlobal: (globalSec: number) => void;
  seekLocal: (localSec: number) => void;
  replay: () => void;
  togglePlay: () => void;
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
      hideIframe = false,
      onTimeUpdate,
      onPlayStateChange,
      onSegmentEnd,
      onDoubleTap,
    },
    ref
  ) {
    const wrapperRef = useRef<HTMLDivElement | null>(null);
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
    const [isMuted, setIsMuted] = useState(false);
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
      // Called synchronously on tap/swipe so iOS Safari keeps playback unlocked across shorts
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
            fs: 1,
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
        relX < 0.28 ? 'left' : relX > 0.72 ? 'right' : 'center';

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

      // Immediate play on first tap (never delay inside setTimeout so mobile Safari honors gesture)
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

      // When already playing, slight delay distinguishes single-tap pause from double-tap ±5s / Got It
      if (singleTapTimerRef.current) window.clearTimeout(singleTapTimerRef.current);
      singleTapTimerRef.current = window.setTimeout(() => {
        singleTapTimerRef.current = null;
        if (!readyRef.current || !playerRef.current) return;
        if (playerRef.current.getPlayerState() === window.YT?.PlayerState.PLAYING) {
          playerRef.current.pauseVideo();
        }
      }, 220);
    };

    const toggleMute = (e: React.MouseEvent) => {
      e.stopPropagation();
      if (!readyRef.current || !playerRef.current) return;
      if (playerRef.current.isMuted()) {
        playerRef.current.unMute();
        setIsMuted(false);
      } else {
        playerRef.current.mute();
        setIsMuted(true);
      }
    };

    const handleFullscreen = (e: React.MouseEvent) => {
      e.stopPropagation();
      if (!hasUserInteracted && readyRef.current && playerRef.current) {
        setHasUserInteracted(true);
        playerRef.current.playVideo();
      }
      const target =
        (containerRef.current?.querySelector('iframe') as HTMLElement | null) ??
        wrapperRef.current;
      if (!target) return;
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      } else if (target.requestFullscreen) {
        target.requestFullscreen().catch(() => {});
      }
    };

    return (
      <div
        ref={wrapperRef}
        className="relative w-full aspect-video bg-zinc-950 overflow-hidden rounded-none border-y border-white/10 sm:rounded-xl sm:border shadow-2xl select-none group"
      >
        {/* Persistent YouTube IFrame container — display:none when poster or mobile drawer is active so OOPIF never bleeds over overlays */}
        <div
          ref={containerRef}
          className={`w-full h-full pointer-events-none [&>iframe]:w-full [&>iframe]:h-full [&>iframe]:block [&>iframe]:border-0 ${
            hideIframe || !hasUserInteracted ? 'hidden' : 'block'
          }`}
        />

        {/* Crisp HD thumbnail poster shown cleanly before first playback interaction or while drawer covers player */}
        {(!hasUserInteracted || hideIframe) && (
          <img
            src={`https://i.ytimg.com/vi/${VIDEO_IDS[audioMode]}/hqdefault.jpg`}
            alt={short.title}
            className="absolute inset-0 w-full h-full object-cover scale-[1.03] brightness-75 pointer-events-none"
          />
        )}

        {/* Interactive Reels tap overlay (tap to play/pause, double-tap left/right for ±5s, double-tap center for Got It) */}
        <div
          onClick={handleSurfaceClick}
          className="absolute inset-0 cursor-pointer flex items-center justify-center transition-colors bg-gradient-to-t from-black/50 via-transparent to-black/20"
        >
          {skipToast && (
            <div className="px-4 py-2 rounded-full bg-black/75 border border-white/20 text-sm font-mono font-bold text-white shadow-xl animate-heart-pop">
              {skipToast}
            </div>
          )}

          {!skipToast && (!isPlaying || !isReady) && (
            <div className="flex flex-col items-center gap-1.5 bg-black/65 backdrop-blur-md px-5 py-3 rounded-2xl border border-white/20 shadow-2xl transition-transform group-hover:scale-105">
              {segmentFinished ? (
                <>
                  <RotateCcw className="w-7 h-7 text-amber-400" />
                  <span className="text-xs font-semibold text-white">Replay Short #{short.id}</span>
                </>
              ) : (
                <>
                  <Play className="w-7 h-7 text-white fill-white ml-0.5" />
                  <span className="text-xs font-medium text-zinc-100">
                    {isReady ? `Play Short #${short.id}` : 'Loading 3D Video…'}
                  </span>
                </>
              )}
            </div>
          )}
        </div>

        {/* Floating Fullscreen + Mute controls (44px-friendly touch targets) */}
        <div className="absolute bottom-2 right-2 z-10 flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleFullscreen}
            aria-label="Fullscreen video"
            title="Fullscreen for inspecting 3D diagrams"
            className="w-9 h-9 rounded-full bg-black/65 hover:bg-black/85 border border-white/15 text-white backdrop-blur-sm flex items-center justify-center transition"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={toggleMute}
            aria-label={isMuted ? 'Unmute video' : 'Mute video'}
            className="w-9 h-9 rounded-full bg-black/65 hover:bg-black/85 border border-white/15 text-white backdrop-blur-sm flex items-center justify-center transition"
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>
    );
  }
);
