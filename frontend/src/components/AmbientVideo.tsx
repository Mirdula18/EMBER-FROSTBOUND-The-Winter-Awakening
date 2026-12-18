import { useEffect, useRef } from 'react';
import clsx from 'clsx';

type AmbientTone = 'cold' | 'aurora' | 'ember' | 'storm';

interface AmbientVideoProps {
  src: string;
  poster: string;
  tone?: AmbientTone;
  placement?: 'fixed' | 'absolute';
  className?: string;
}

/** Decorative, muted motion only. It never carries gameplay or state information. */
export function AmbientVideo({
  src,
  poster,
  tone = 'cold',
  placement = 'absolute',
  className,
}: AmbientVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const compact = window.matchMedia('(max-width: 639px)').matches;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (reduced || compact || connection?.saveData) {
      video.pause();
      return undefined;
    }

    let visible = false;
    let finished = false;
    let timer: number | undefined;

    const stop = (): void => {
      window.clearTimeout(timer);
      video.pause();
    };

    const start = (): void => {
      if (!visible || document.hidden || finished) return;
      window.clearTimeout(timer);
      void video.play().catch(() => undefined);
      // DECISION: decorative motion rests before five seconds so no pause control is needed.
      timer = window.setTimeout(() => {
        finished = true;
        stop();
      }, 4800);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        visible = entries.some((entry) => entry.isIntersecting);
        if (visible) start();
        else stop();
      },
      { threshold: 0.05 },
    );
    observer.observe(video);

    const onVisibility = (): void => {
      if (document.hidden) stop();
      else start();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      stop();
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      data-tone={tone}
      data-fixed={placement === 'fixed'}
      className={clsx('ambient-layer', className)}
    >
      <video ref={videoRef} src={src} poster={poster} muted playsInline preload="none" />
      <div className="ambient-layer__scrim" />
    </div>
  );
}
