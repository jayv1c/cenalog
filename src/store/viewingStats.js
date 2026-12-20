// One record per watched/partial title or episode, and one per extra session.
export function viewingSourceStats(library, type) {
  const counts = new Map();
  let unreported = 0;
  const count = (source) => {
    const label = typeof source === 'string' ? source.trim() : '';
    if (!label) { unreported++; return; }
    const key = label.toLocaleLowerCase('pt-BR');
    const current = counts.get(key) || { label, count: 0 };
    counts.set(key, { ...current, count: current.count + 1 });
  };
  Object.values(library || {}).forEach((entry) => {
    if (entry.meta?.type !== type) return;
    if (type === 'movie' && (entry.watched || entry.movieInProgress)) count(entry.viewingSource);
    if (type === 'series') Object.values(entry.seasonRecords || {}).forEach((season) =>
      Object.values(season.episodes || {}).forEach((episode) => {
        if (episode.watched || episode.progressMinutes > 0) count(episode.viewingSource);
      }));
    (entry.viewingSessions || []).forEach((session) => count(session.source));
  });
  const top = [...counts.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'pt-BR')).slice(0, 5);
  return { top, unreported };
}
