import { useEffect, useState } from 'react';
import { todayIsoDate } from '../utils/format';

export function useTodayDate(): string {
  const [today, setToday] = useState(todayIsoDate);

  useEffect(() => {
    const syncDate = () => {
      const current = todayIsoDate();
      setToday((prev) => (prev === current ? prev : current));
    };

    document.addEventListener('visibilitychange', syncDate);
    window.addEventListener('focus', syncDate);
    const interval = window.setInterval(syncDate, 60_000);

    return () => {
      document.removeEventListener('visibilitychange', syncDate);
      window.removeEventListener('focus', syncDate);
      window.clearInterval(interval);
    };
  }, []);

  return today;
}
