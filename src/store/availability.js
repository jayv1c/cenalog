const GROUPS = [
  ['flatrate', 'Assinatura'], ['free', 'Gratuito'], ['ads', 'Com anúncios'],
  ['rent', 'Aluguel'], ['buy', 'Compra'],
];

export function summarizeAvailability(region, releases, today, recentSince) {
  const providers = GROUPS.flatMap(([key, label]) => {
    const seen = new Set();
    const names = (region?.[key] || []).filter((p) => {
      if (!p.provider_name || seen.has(p.provider_id)) return false;
      seen.add(p.provider_id);
      return true;
    }).sort((a, b) => (a.display_priority ?? 999) - (b.display_priority ?? 999))
      .map((p) => p.provider_name);
    return names.length ? [{ label, names }] : [];
  });
  const dates = [...new Set((releases || []).filter((r) => [2, 3].includes(r.type))
    .map((r) => r.release_date?.slice(0, 10)).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '')))].sort();
  const recent = dates.filter((d) => d >= recentSince && d <= today).at(-1) || null;
  const upcoming = dates.find((d) => d > today) || null;
  let link = null;
  try {
    const url = new URL(region?.link);
    if (url.protocol === 'https:' && ['themoviedb.org', 'www.themoviedb.org', 'justwatch.com', 'www.justwatch.com'].includes(url.hostname)) link = url.href;
  } catch { /* no valid link */ }
  return { providers, recent, upcoming, link };
}
