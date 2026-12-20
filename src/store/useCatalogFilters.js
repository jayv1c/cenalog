import { useEffect, useMemo, useState } from 'react';
import { fetchProvidersList, fetchTitleProviders } from '../api/catalog';

const providerCache = new Map();

export function useCatalogFilters(items, key, enabled) {
  const [genre, setGenre] = useState('');
  const [year, setYear] = useState('');
  const [provider, setProvider] = useState('');
  const [providers, setProviders] = useState([]);
  const [matches, setMatches] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let cancelled = false;
    if (!enabled || !key) { setProviders([]); setProvider(''); return; }
    fetchProvidersList(key).then((list) => { if (!cancelled) setProviders(list); }).catch(() => {
      if (!cancelled) setError('Não foi possível carregar as plataformas.');
    });
    return () => { cancelled = true; };
  }, [key, enabled]);
  const genres = useMemo(() => [...new Set(items.flatMap((i) => i.genres || []))].sort((a, b) => a.localeCompare(b)), [items]);
  useEffect(() => {
    let cancelled = false;
    if (!enabled || !key || !provider || !items.length) { setMatches(null); setBusy(false); return; }
    setBusy(true); setError(''); setMatches(null);
    const run = async () => {
      const found = new Set();
      let failed = false;
      for (let i = 0; i < items.length && !cancelled; i += 6) {
        await Promise.all(items.slice(i, i + 6).map(async (item) => {
          if (item.source !== 'tmdb') return;
          const cacheKey = key + ':' + item.id;
          try {
            let value = providerCache.get(cacheKey);
            if (!value) {
              value = await fetchTitleProviders(item, key);
              providerCache.set(cacheKey, value);
            }
            if (value.has(provider)) found.add(item.id);
          } catch { failed = true; }
        }));
      }
      if (!cancelled) { setMatches(found); setBusy(false); if (failed) setError('Algumas plataformas não puderam ser verificadas.'); }
    };
    run();
    return () => { cancelled = true; };
  }, [items, key, provider, enabled]);
  const filtered = useMemo(() => items.filter((i) =>
    (!genre || i.genres?.includes(genre)) && (!year || String(i.year) === year) &&
    (!provider || matches?.has(i.id))), [items, genre, year, provider, matches]);
  return { genre, setGenre, year, setYear, provider, setProvider, providers, genres, filtered, busy, error };
}
