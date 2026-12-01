import { useMemo, useRef } from 'react';

type Props = {
  currentStep: number;
  totalSteps: number;
  isPlaying: boolean;
  speed: number;
  onPrev: () => void;
  onNext: () => void;
  onPlayPause: () => void;
  onReset: () => void;
  onSpeedChange: (value: number) => void;
  onSeek: (step: number) => void;
};

const SPEED_OPTIONS = [0.5, 1, 1.5, 2, 3];

export function PlaybackControls(props: Props) {
  const { currentStep, totalSteps, isPlaying, speed, onPrev, onNext, onPlayPause, onReset, onSpeedChange, onSeek } =
    props;

  const trackRef = useRef<HTMLDivElement | null>(null);

  const progressPercent = useMemo(() => {
    if (totalSteps <= 1) {
      return 0;
    }
    return (currentStep / (totalSteps - 1)) * 100;
  }, [currentStep, totalSteps]);

  function seekByClientX(clientX: number) {
    const track = trackRef.current;
    if (!track || totalSteps <= 1) {
      return;
    }
    const rect = track.getBoundingClientRect();
    const ratio = Math.min(Math.max((clientX - rect.left) / rect.width, 0), 1);
    onSeek(Math.round(ratio * (totalSteps - 1)));
  }

  return (
    <footer className="playback-footer" data-testid="playback-controls">
      <div className="playback-row">
        <button type="button" data-testid="prev-step-btn" className="playback-btn" onClick={onPrev}>
          上一步 [←]
        </button>
        <button type="button" data-testid="play-pause-btn" className="playback-btn primary" onClick={onPlayPause}>
          {isPlaying ? '暂停 [Space]' : '播放 [Space]'}
        </button>
        <button type="button" data-testid="next-step-btn" className="playback-btn" onClick={onNext}>
          下一步 [→]
        </button>
        <button type="button" data-testid="reset-playback-btn" className="playback-btn" onClick={onReset}>
          重置 [R]
        </button>

        <div className="speed-group">
          {SPEED_OPTIONS.map((item) => (
            <button
              key={item}
              type="button"
              className={item === speed ? 'speed-btn active' : 'speed-btn'}
              data-testid={`speed-${item}x`}
              onClick={() => onSpeedChange(item)}
            >
              {item}x
            </button>
          ))}
        </div>
      </div>

      <div
        ref={trackRef}
        data-testid="timeline-track"
        className="timeline-track"
        onPointerDown={(event) => {
          event.preventDefault();
          seekByClientX(event.clientX);
          const onMove = (moveEvent: PointerEvent) => seekByClientX(moveEvent.clientX);
          const onUp = () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
          };
          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
        }}
      >
        <div className="timeline-rail" />
        <div className="timeline-played" data-testid="timeline-played" style={{ width: `${progressPercent}%` }} />
        <div className="timeline-thumb" style={{ left: `${progressPercent}%` }} />
      </div>

      <div className="timeline-meta" data-testid="timeline-meta">
        Step {Math.min(currentStep + 1, Math.max(totalSteps, 1))} / {Math.max(totalSteps, 1)}
      </div>
    </footer>
  );
}
