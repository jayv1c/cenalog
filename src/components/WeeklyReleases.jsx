import { useEffect, useState } from 'react';
import { CalendarDays, Film, RefreshCw, Star, Tv } from 'lucide-react';
import { fetchHomeDiscoveries } from '../api/weekly';
import { dateLabel } from '../store/dates';

function DiscoveryCard({ release, onOpen, trending }) {
  const movie = release.item.type === 'movie';
  return <button type="button" className="release-card" onClick={() => onOpen(release.item)}>
    <div className="release-poster">
      {release.item.poster ? <img src={release.item.poster} alt="" loading="lazy" />
        : <div className="release-placeholder">{movie ? <Film size={25} /> : <Tv size={25} />}</div>}
      <span className="release-tag">{release.label}</span>
    </div>
    <strong>{release.item.title}</strong>
    {trending ? <span className="release-date"><Star size={13} /> {release.item.communityRating ? release.item.communityRating.toFixed(1) : 'Série'}</span>
      : <span className="release-date"><CalendarDays size={13} /> {dateLabel(release.date)}</span>}
  </button>;
}

function Shelf({ title, description, group, onOpen, trending, unavailable, heading }) {
  return <section className="discovery-shelf">
    <div className="discovery-heading">{heading || <h3>{title}</h3>}<p>{description}</p></div>
    {unavailable ? <p className="weekly-note">{unavailable}</p> : group?.error
      ? <p className="weekly-note">Não foi possível carregar esta seção. Tente atualizar.</p>
      : group?.items?.length ? <div className="release-shelf">
        {group.items.map((release) => <DiscoveryCard key={release.key} release={release} onOpen={onOpen} trending={trending} />)}
      </div> : <p className="weekly-note">Nenhum título encontrado neste período.</p>}
  </section>;
}

function DiscoveryTabs({ label, options }) {
  const [selected, setSelected] = useState(0);
  const current = options[selected];
  const heading = <div className="discovery-switch" role="group" aria-label={label}>
      {options.map((option, index) => <button key={option.title} type="button"
        aria-pressed={selected === index} onClick={() => setSelected(index)}>{option.title}</button>)}
    </div>;
  return <Shelf {...current} heading={heading} />;
}

export default function WeeklyReleases({ tmdbKey, onOpen, onSettings }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchHomeDiscoveries(tmdbKey, attempt > 0).then((result) => {
      if (active) { setData(result); setLoading(false); }
    }).catch(() => {
      if (active) { setData(null); setLoading(false); }
    });
    return () => { active = false; };
  }, [tmdbKey, attempt]);
  const trending = { ...data?.trending, items: (data?.trending?.items || []).map((item) => ({
    key: item.id, item, label: 'Série',
  })) };
  return <div className="weekly-section">
    <div className="weekly-heading">
      <div><div className="section-kicker"><Film size={14} /> DESCOBRIR</div><h2>Explore o catálogo</h2></div>
      <button type="button" className="calendar-arrow" aria-label="Atualizar indicações"
        onClick={() => setAttempt((n) => n + 1)} disabled={loading}><RefreshCw size={16} /></button>
    </div>
    {loading ? <div className="weekly-empty" role="status">Buscando filmes e séries…</div> : !data
      ? <p className="weekly-note">Não foi possível carregar as indicações. Tente atualizar.</p> : <>
        {!tmdbKey && <p className="weekly-note">Para incluir filmes, <button type="button" onClick={onSettings}>conecte o TMDB</button>.</p>}
        <DiscoveryTabs label="Filmes" options={[
          { title: 'Em cartaz nos cinemas', description: 'Estimativa pelo lançamento nos cinemas brasileiros nos últimos 28 dias.',
            group: data.cinema, onOpen, unavailable: !tmdbKey ? 'Conecte o TMDB para ver os filmes.' : null },
          { title: 'Próximas estreias', description: 'Lançamentos previstos no Brasil para os próximos 21 dias.',
            group: data.upcoming, onOpen, unavailable: !tmdbKey ? 'Conecte o TMDB para ver as estreias.' : null },
        ]} />
        <DiscoveryTabs label="Séries" options={[
          { title: 'Séries em alta', description: tmdbKey ? 'Séries em destaque no TMDB nesta semana.' : 'Séries bem avaliadas no catálogo TVmaze.',
            group: trending, onOpen, trending: true },
          { title: 'Novas temporadas', description: 'Temporadas com estreia nos últimos ou próximos 7 dias, segundo o TVmaze.',
            group: data.seasons, onOpen },
        ]} />
      </>}
    <p className="weekly-credit">Filmes e destaques pelo <a href="https://www.themoviedb.org/" target="_blank" rel="noreferrer">TMDB</a>.
      Temporadas pelo <a href="https://www.tvmaze.com/" target="_blank" rel="noreferrer">TVmaze</a>.
      A presença de sessões no cinema depende da cidade.</p>
  </div>;
}
