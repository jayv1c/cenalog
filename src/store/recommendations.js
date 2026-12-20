const normalize = (value) => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const identity = (item) => `${item.type}:${normalize(item.title)}:${item.year || ''}`;

export function tasteSeeds(library) {
  return Object.values(library || {}).flatMap((entry) => {
    const item = entry.meta;
    if (!item?.id) return [];
    const episodeRatings = Object.values(entry.seasonRecords || {}).flatMap((season) =>
      Object.values(season.episodes || {}).map((ep) => ep.rating).filter(Number.isFinite));
    const seasonRatings = Object.values(entry.seasonRecords || {}).map((season) => season.rating).filter(Number.isFinite);
    const scores = episodeRatings.length ? episodeRatings : seasonRatings;
    const rating = Number.isFinite(entry.overallRating) ? entry.overallRating
      : scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
    const watched = entry.watched || entry.movieInProgress || Object.values(entry.seasonRecords || {})
      .some((s) => Object.values(s.episodes || {}).some((e) => e.watched || e.progressMinutes > 0));
    if (rating === null && !watched) return [];
    const weight = rating === null ? 0.35 : (rating - 5) / 5;
    return [{ item, weight, rating }];
  }).sort((a, b) => b.weight - a.weight);
}

export function rankRecommendations(candidates, seeds, library, limit = 8) {
  const known = Object.values(library || {}).map((e) => e.meta).filter(Boolean);
  const knownIds = new Set(known.map((i) => i.id));
  const knownNames = new Set(known.map(identity));
  const merged = new Map();
  candidates.forEach(({ item, seed }) => {
    if (!item?.id || knownIds.has(item.id) || knownNames.has(identity(item))) return;
    const key = identity(item);
    const current = merged.get(key) || { item, score: 0, reasons: new Set() };
    if (seed && seed.weight > 0) {
      current.score += seed.weight * 3;
      current.reasons.add(seed.item.title);
    } else if (!seed) current.score += 0.1;
    merged.set(key, current);
  });
  for (const result of merged.values()) {
    const genres = new Set((result.item.genres || []).map(normalize));
    const matches = new Map();
    seeds.forEach((seed) => (seed.item.genres || []).forEach((genre) => {
      const g = normalize(genre);
      if (genres.has(g) && g !== 'geral') {
        result.score += seed.weight * (seed.item.type === result.item.type ? 0.8 : 0.5);
        if (seed.weight > 0) matches.set(g, genre);
      }
    }));
    result.genres = [...matches.values()].slice(0, 2);
    result.reason = [...result.reasons].slice(0, 2).join(', ');
  }
  const sorted = [...merged.values()].sort((a, b) => b.score - a.score ||
    (b.item.communityRating || 0) - (a.item.communityRating || 0));
  return ['movie', 'series'].flatMap((type) => sorted.filter((r) => r.item.type === type).slice(0, limit));
}
