import { fetchRelatedTitles, fetchTrendingCatalog, searchOnlineCatalog } from './catalog';
import { rankRecommendations, tasteSeeds } from '../store/recommendations';

const clean = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export async function loadRecommendations(library, key) {
  const seeds = tasteSeeds(library);
  if (!seeds.length) return { results: [], hasHistory: false, partial: false };
  const positive = seeds.filter((s) => s.weight > 0).slice(0, 6);
  let failures = 0;
  const jobs = positive.map(async (seed) => {
    let item = seed.item;
    if (!key) return [];
    if (item.source === 'tvmaze') {
      const { items } = await searchOnlineCatalog(item.title, key, 'series');
      item = items.find((i) => clean(i.title) === clean(seed.item.title) &&
        (!seed.item.year || i.year === seed.item.year));
      if (!item) return [];
    }
    return (await fetchRelatedTitles(item, key)).slice(0, 12).map((item) => ({ item, seed }));
  });
  const types = key ? ['movie', 'series'] : ['series'];
  types.forEach((type) => jobs.push(fetchTrendingCatalog(key, type)
    .then(({ items }) => items.filter((i) => i.poster).slice(0, 20).map((item) => ({ item })))));
  const settled = await Promise.allSettled(jobs);
  const candidates = settled.flatMap((r) => r.status === 'fulfilled' ? r.value : (failures++, []));
  if (failures === jobs.length) throw new Error('Não foi possível carregar as indicações.');
  return { results: rankRecommendations(candidates, seeds, library), hasHistory: true, partial: failures > 0 };
}
