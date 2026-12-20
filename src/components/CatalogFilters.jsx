export default function CatalogFilters({ filters: f, hasKey }) {
  return <div className="catalog-filters">
    <label>Gênero <select className="input" value={f.genre} onChange={(e) => f.setGenre(e.target.value)}>
      <option value="">Todos</option>{f.genres.map((g) => <option key={g} value={g}>{g}</option>)}
    </select></label>
    <label>Ano <input className="input" type="number" min="1900" max="2100" placeholder="Todos" value={f.year} onChange={(e) => f.setYear(e.target.value)} /></label>
    <label>Assinatura no Brasil <select className="input" disabled={!hasKey} value={f.provider} onChange={(e) => f.setProvider(e.target.value)}>
      <option value="">Todas</option>{f.providers.map((p) => <option key={p.provider_id} value={String(p.provider_id)}>{p.provider_name}</option>)}
    </select></label>
    {(f.genre || f.year || f.provider) && <button type="button" className="btn" onClick={() => { f.setGenre(''); f.setYear(''); f.setProvider(''); }}>Limpar filtros</button>}
    {f.provider && <small>Dados de streaming por <a href="https://www.justwatch.com/br" target="_blank" rel="noreferrer">JustWatch</a>, via TMDB.</small>}
    {f.error && <small role="status">{f.error}</small>}
  </div>;
}
