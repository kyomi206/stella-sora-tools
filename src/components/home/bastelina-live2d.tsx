'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { X } from 'lucide-react';

const INTERACTION_MOTIONS = ['ChatA', 'ChatB', 'ChatC', 'ChatD', 'ChatE'];

export function BastelinaLive2D() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const figureRef = useRef<HTMLButtonElement | null>(null);
  const l2dInstanceRef = useRef<any>(null);

  const [isLoaded, setIsLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);

  const lastMotionRef = useRef<string>('');
  const lastInteractTimeRef = useRef<number>(0);

  // Match lg:block so the hidden phone layout never loads or runs WebGL.
  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotionChoice = () => {
      try {
        const saved = localStorage.getItem('sstt_bastelina_minimized');
        setIsMinimized(saved === null ? reducedMotion.matches : saved === 'true');
      } catch {
        setIsMinimized(reducedMotion.matches);
      }
    };
    syncMotionChoice();
    reducedMotion.addEventListener('change', syncMotionChoice);
    const desktop = window.matchMedia('(min-width: 64rem)');
    const syncViewport = () => setIsDesktop(desktop.matches);
    syncViewport();
    desktop.addEventListener('change', syncViewport);
    return () => {
      desktop.removeEventListener('change', syncViewport);
      reducedMotion.removeEventListener('change', syncMotionChoice);
    };
  }, []);

  // Trigger a random interaction motion (ChatA..ChatE)
  const playRandomInteraction = useCallback((cooldownMs = 600) => {
    if (!l2dInstanceRef.current) return;

    const now = Date.now();
    if (now - lastInteractTimeRef.current < cooldownMs) return;
    lastInteractTimeRef.current = now;

    const candidates = INTERACTION_MOTIONS.filter((m) => m !== lastMotionRef.current);
    const chosen = candidates[Math.floor(Math.random() * candidates.length)] || INTERACTION_MOTIONS[0];
    lastMotionRef.current = chosen;

    try {
      const motions = l2dInstanceRef.current.getMotions?.() || {};
      if (motions[chosen]) {
        l2dInstanceRef.current.playMotion(chosen, 0, 3);
      } else if (motions.TapBody) {
        l2dInstanceRef.current.playMotion('TapBody', undefined, 3);
      } else if (motions.Idle) {
        l2dInstanceRef.current.playMotion('Idle', 0, 3);
      }
    } catch (err) {
      console.warn('[Bastelina] Motion trigger error:', err);
    }
  }, []);

  const playRandomInteractionRef = useRef(playRandomInteraction);
  useEffect(() => {
    playRandomInteractionRef.current = playRandomInteraction;
  }, [playRandomInteraction]);

  // Manage render loop and play interaction when tab visibility changes
  useEffect(() => {
    if (!isLoaded || isMinimized) return;

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        // Pause WebGL rendering loop when tab is backgrounded
        l2dInstanceRef.current?.stop?.();
      } else if (document.visibilityState === 'visible') {
        // Resume WebGL rendering loop and greet user
        l2dInstanceRef.current?.start?.();
        setTimeout(() => {
          playRandomInteractionRef.current(1000);
        }, 300);
      }
    };

    const handleFocus = () => {
      l2dInstanceRef.current?.start?.();
      setTimeout(() => {
        playRandomInteractionRef.current(1000);
      }, 300);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
    };
  }, [isLoaded, isMinimized]);

  // The figure can overlap tool cards again. Only empty space under her responds
  // to a pointer tap; links, text selection and the scroll gesture keep precedence.
  useEffect(() => {
    if (!isLoaded || isMinimized || !isDesktop) return;
    const greetOnEmptySpace = (event: MouseEvent) => {
      const rect = figureRef.current?.getBoundingClientRect();
      if (!rect || !event.isTrusted || event.detail === 0 || event.defaultPrevented || event.button !== 0 ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || window.getSelection()?.toString()) return;
      if (!(event.target instanceof Element) ||
          event.target.closest('a, button, input, select, textarea, summary, label, [role="button"], [contenteditable]')) return;
      if (event.clientX >= rect.left && event.clientX <= rect.right &&
          event.clientY >= rect.top && event.clientY <= rect.bottom) playRandomInteraction(600);
    };
    document.addEventListener('click', greetOnEmptySpace);
    return () => document.removeEventListener('click', greetOnEmptySpace);
  }, [isLoaded, isMinimized, isDesktop, playRandomInteraction]);

  // Load Live2D Model
  useEffect(() => {
    if (!isDesktop || isMinimized || loadError) {
      setIsLoaded(false);
      return;
    }

    let isMounted = true;
    let l2d: any = null;

    const disableMouseTracking = (instance: any) => {
      try {
        const l2d6 = instance?._state?.l2d6Model;
        if (l2d6) {
          if (l2d6.mouseMoveEventListener) {
            document.removeEventListener('mousemove', l2d6.mouseMoveEventListener);
            l2d6.mouseMoveEventListener = null;
          }
          if (l2d6.mouseEndedEventListener) {
            document.removeEventListener('mouseout', l2d6.mouseEndedEventListener);
            l2d6.mouseEndedEventListener = null;
          }
          l2d6.onMouseMove = () => {};
          l2d6.onMouseEnd = () => {};
          l2d6._subdelegates?.[0]?.getLive2DManager()?.onDrag(0, 0);
        }

        const l2d2 = instance?._state?.l2d2Model;
        if (l2d2?._boundMouseEvent) {
          document.removeEventListener('mousemove', l2d2._boundMouseEvent);
        }
      } catch (err) {
        console.warn('[Bastelina] Failed to disable mouse tracking:', err);
      }
    };

    if (typeof window !== 'undefined') {
      (window as any).__L2D_MAX_DPR = 1.25;
    }

    let cancelTimer: any = null;
    let cancelIdle: any = null;

    const startLoad = () => {
      import('@/lib/l2d')
        .then(({ init }) => {
        if (!isMounted || !canvasRef.current) return;

        try {
          l2d = init(canvasRef.current);
          l2dInstanceRef.current = l2d;
          disableMouseTracking(l2d);

          if (typeof window !== 'undefined') {
            (window as any).__sstt_bastelina = l2d;
          }

          let modelReady = false;
          l2d.on('loaded', () => {
            if (!isMounted) return;
            modelReady = true;
            setIsLoaded(true);
            disableMouseTracking(l2d);

            // Greet user with a random interaction when switching to Home
            setTimeout(() => {
              if (isMounted) {
                playRandomInteractionRef.current(0);
              }
            }, 300);
          });

          l2d.load({
            path: '/live2d/bastelina/bastelina.model3.json',
            scale: 1.38,
            position: [0.22, -0.415],
            logLevel: 'warn',
          }).then(() => {
            // The loader can resolve without a loaded event on fetch or WebGL failure.
            if (isMounted && !modelReady) setLoadError(true);
          }).catch((err: any) => {
            console.error('[Bastelina] Failed to load model:', err);
            if (isMounted) setLoadError(true);
          });
        } catch (err) {
          console.error('[Bastelina] Init error:', err);
          if (isMounted) setLoadError(true);
        }
      })
      .catch((err) => {
        console.error('[Bastelina] Dynamic import error:', err);
        if (isMounted) setLoadError(true);
      });
    };

    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      cancelIdle = (window as any).requestIdleCallback(startLoad, { timeout: 250 });
    } else {
      cancelTimer = setTimeout(startLoad, 80);
    }

    return () => {
      isMounted = false;
      if (cancelIdle && typeof window !== 'undefined' && 'cancelIdleCallback' in window) {
        (window as any).cancelIdleCallback(cancelIdle);
      }
      if (cancelTimer) {
        clearTimeout(cancelTimer);
      }
      if (l2d) {
        try {
          l2d.destroy();
        } catch (e) {
          console.warn('[Bastelina] Cleanup warning:', e);
        }
      }
      l2dInstanceRef.current = null;
      if (typeof window !== 'undefined') {
        delete (window as any).__sstt_bastelina;
      }
    };
  }, [isDesktop, isMinimized, loadError]);

  const toggleMinimize = (minimized: boolean) => {
    setIsMinimized(minimized);
    try {
      localStorage.setItem('sstt_bastelina_minimized', minimized ? 'true' : 'false');
    } catch {}
  };

  if (loadError) {
    return null;
  }

  const toggleLabel = isMinimized ? 'Show Bastelina' : 'Minimize Bastelina';
  return (
    <aside
      aria-label="Bastelina Mascot"
      data-home-mascot={isMinimized ? 'minimized' : 'open'}
      className={isMinimized
        ? 'pointer-events-none fixed bottom-4 right-4 z-20 hidden lg:block'
        : 'sstt-home-mascot group pointer-events-none fixed bottom-0 z-20 hidden select-none lg:block'}
    >
      {/* Keep a single toggle mounted so keyboard focus survives both actions. */}
      <button
        type="button"
        onClick={() => toggleMinimize(!isMinimized)}
        aria-label={toggleLabel}
        aria-expanded={!isMinimized}
        title={toggleLabel}
        className={`home-mascot-toggle pointer-events-auto ${isMinimized ? 'is-restored' : 'is-open'}`}
      >
        {isMinimized ? (
          <>
            <img src="/bastelina.png" alt="" className="size-6 rounded-full object-contain" />
            {toggleLabel}
          </>
        ) : <X className="size-3.5" aria-hidden="true" />}
      </button>
      {!isMinimized && (
        <div className={`relative h-full transition-opacity motion-reduce:transition-none ${isLoaded ? 'opacity-100' : 'opacity-0'}`}>
          <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none block size-full" />
          <button
            type="button"
            ref={figureRef}
            disabled={!isLoaded}
            onClick={() => playRandomInteraction(600)}
            aria-label="Interact with Bastelina"
            title="Click to interact with Bastelina"
            className="home-mascot-figure pointer-events-none absolute rounded-t-full focus-visible:outline-2 focus-visible:outline-info"
          />
        </div>
      )}
    </aside>
  );
}
