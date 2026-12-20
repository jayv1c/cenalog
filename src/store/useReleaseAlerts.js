import { useEffect, useRef } from 'react';
import { fetchSeasonPremieres } from '../api/catalog';
import { localDate, validDate } from './dates';

export function useReleaseAlerts(library, tmdbKey, saveCheck, enabled) {
  const latest = useRef(library);
  const attempts = useRef(new Map());
  useEffect(() => { latest.current = library; }, [library]);
  const followed = Object.values(library).filter((e) => e.releaseAlerts).map((e) => e.meta?.id).sort().join('|');
  useEffect(() => {
    if (!enabled) return;
    let stopped = false;
    let running = false;
    const check = async () => {
      if (running) return;
      running = true;
      const today = localDate();
      const entries = Object.values(latest.current).filter((e) => e.releaseAlerts && e.meta?.type === 'series' && !e.meta.seriesEnded && e.releaseCheckedAt !== today);
      for (const entry of entries) {
        if (stopped) break;
        const id = entry.meta.id;
        if (Date.now() - (attempts.current.get(id) || 0) < 15 * 60 * 1000) continue;
        attempts.current.set(id, Date.now());
        try {
          const seasons = await fetchSeasonPremieres(entry.meta, tmdbKey);
          const since = validDate(entry.releaseCheckedAt) ? entry.releaseCheckedAt : today;
          const alerts = seasons.filter((s) => validDate(s.date) && s.date >= since && s.date <= today && s.number > 1)
            .map((s) => ({ key: `${id}-season-${s.number}`, season: s.number, date: s.date }));
          if (!stopped) saveCheck(id, today, alerts);
        } catch { /* Try again on the next check. */ }
        if (stopped) attempts.current.delete(id);
      }
      running = false;
    };
    check();
    const timer = setInterval(check, 15 * 60 * 1000);
    window.addEventListener('focus', check);
    return () => { stopped = true; clearInterval(timer); window.removeEventListener('focus', check); };
  }, [tmdbKey, saveCheck, followed, enabled]);
}
