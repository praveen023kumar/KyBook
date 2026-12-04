import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  useLocation,
  useNavigationType,
  type Location,
} from 'react-router-dom';

type TransitionDirection = 'forward' | 'back' | 'tab' | 'none';

const PRIMARY_TAB_PATHS = new Set(['/', '/calendar', '/orders', '/more']);
const SLIDE_DURATION_MS = 280;
const TAB_DURATION_MS = 150;

interface ScreenTransitionProps {
  children: (location: Location) => ReactNode;
}

/**
 * Renders React Router routes with React Native–style stack slide and tab fade transitions.
 */
export function ScreenTransition({ children }: ScreenTransitionProps) {
  const location = useLocation();
  const navigationType = useNavigationType();

  const [currentLocation, setCurrentLocation] = useState<Location>(location);
  const [exitingLocation, setExitingLocation] = useState<Location | null>(null);
  const [direction, setDirection] = useState<TransitionDirection>('none');

  const prevIdxRef = useRef<number>(
    typeof window.history.state?.idx === 'number' ? window.history.state.idx : 0
  );
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (location.pathname === currentLocation.pathname && location.search === currentLocation.search) {
      return;
    }

    const nextIdx =
      typeof window.history.state?.idx === 'number' ? window.history.state.idx : prevIdxRef.current;

    let nextDirection: TransitionDirection;
    if (navigationType === 'POP' || nextIdx < prevIdxRef.current) {
      nextDirection = 'back';
    } else if (
      PRIMARY_TAB_PATHS.has(currentLocation.pathname) &&
      PRIMARY_TAB_PATHS.has(location.pathname)
    ) {
      nextDirection = 'tab';
    } else if (navigationType === 'REPLACE') {
      nextDirection = 'tab';
    } else {
      nextDirection = 'forward';
    }

    prevIdxRef.current = nextIdx;

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    setExitingLocation(currentLocation);
    setCurrentLocation(location);
    setDirection(nextDirection);

    const duration = nextDirection === 'tab' ? TAB_DURATION_MS : SLIDE_DURATION_MS;
    timerRef.current = window.setTimeout(() => {
      setExitingLocation(null);
      setDirection('none');
      timerRef.current = null;
    }, duration);
  }, [location, navigationType, currentLocation]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const isTransitioning = exitingLocation !== null && direction !== 'none';

  const enterClass =
    direction === 'forward'
      ? 'screen-push-enter z-10 shadow-[-8px_0_24px_rgba(15,23,42,0.12)] dark:shadow-[-8px_0_24px_rgba(0,0,0,0.45)]'
      : direction === 'back'
        ? 'screen-pop-enter z-0'
        : direction === 'tab'
          ? 'screen-tab-enter z-10'
          : '';

  const exitClass =
    direction === 'forward'
      ? 'screen-push-exit z-0'
      : direction === 'back'
        ? 'screen-pop-exit z-20 shadow-[-8px_0_24px_rgba(15,23,42,0.12)] dark:shadow-[-8px_0_24px_rgba(0,0,0,0.45)]'
        : direction === 'tab'
          ? 'screen-tab-exit z-0'
          : '';

  return (
    <div className={isTransitioning ? 'relative w-full overflow-x-hidden' : 'w-full'}>
      {isTransitioning && exitingLocation && (
        <div
          key={`exit-${exitingLocation.key}`}
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 bg-slate-50 dark:bg-slate-950 ${exitClass}`}
        >
          {children(exitingLocation)}
        </div>
      )}

      <div
        key={`enter-${currentLocation.key}`}
        className={
          isTransitioning
            ? `relative bg-slate-50 dark:bg-slate-950 ${enterClass}`
            : 'w-full'
        }
      >
        {children(currentLocation)}
      </div>
    </div>
  );
}
