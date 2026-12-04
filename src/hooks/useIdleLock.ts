import { useEffect, useRef } from 'react';

export function useIdleLock(
  enabled: boolean,
  timeoutMinutes: number,
  onLock: () => void
) {
  const lastActiveRef = useRef<number>(Date.now());
  const onLockRef = useRef(onLock);
  onLockRef.current = onLock;

  useEffect(() => {
    if (!enabled || timeoutMinutes <= 0) return;

    const timeoutMs = timeoutMinutes * 60 * 1000;
    lastActiveRef.current = Date.now();

    const markActive = () => {
      lastActiveRef.current = Date.now();
    };

    const checkIdle = () => {
      if (Date.now() - lastActiveRef.current >= timeoutMs) {
        onLockRef.current();
      }
    };

    const events = ['mousemove', 'keydown', 'touchstart', 'click', 'scroll'];
    for (const evt of events) {
      window.addEventListener(evt, markActive, { passive: true });
    }
    document.addEventListener('visibilitychange', checkIdle);
    const interval = window.setInterval(checkIdle, 15000);

    return () => {
      for (const evt of events) {
        window.removeEventListener(evt, markActive);
      }
      document.removeEventListener('visibilitychange', checkIdle);
      window.clearInterval(interval);
    };
  }, [enabled, timeoutMinutes]);
}
