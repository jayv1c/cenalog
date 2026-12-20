import { useEffect, useState } from 'react';
import { CalendarDays, Film, RefreshCw, Tv } from 'lucide-react';
import { fetchWeeklyReleases, weekRange } from '../api/weekly';
import { dateLabel } from '../store/dates';

function ReleaseCard({ release, onOpen }) {
  const movie = release.item.type === 'movie';
  return <button type="button" className="release-card" onClick={() => onOpen(release.item)}>
    <div className="release-poster">
      {release.item.poster ? <img src={release.item.poster} alt="" loading="lazy" />
        : <div className="release-placeholder">{movie ? <Film size={25} /> : <Tv size={25} />}</div>}
      <span className="release-tag">{release.label}</span>
    </div>
    <strong>{release.item.title}</strong>
    <span className="release-date"><CalendarDays size={13} /> {dateLabel(release.date)}</span>
  </button>;
}

export default function WeeklyReleases({ tmdbKey, onOpen, onSettings }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchWeeklyReleases(tmdbKey, attempt > 0).then((result) => {
      if (active) { setData(result); setLoading(false); }
    }).catch(() => {
      if (active) { setData(null); setLoading(false); }
    });
    return () => { active = false; };
  }, [tmdbKey, attempt]);
  const [start, end] = weekRange();
  const releases = [...(data?.movies || []), ...(data?.series || [])].sort((a, b) => a.date.localeCompare(b.date));
  return <section className="weekly-section">
    <div className="weekly-heading">
      <div>
        <div className="section-kicker"><CalendarDays size={14} /> LANÇAMENTOS</div>
        <h2>Indicações da semana</h2>
        <p>De {dateLabel(start)} a {dateLabel(end)}</p>
      </div>
      <button type="button" className="calendar-arrow" aria-label="Atualizar indicações"
        onClick={() => setAttempt((n) => n + 1)} disabled={loading}><RefreshCw size={16} /></button>
    </div>
    {loading ? <div className="weekly-empty" role="status">Buscando lançamentos da semana…</div>
      : releases.length ? <div className="release-shelf">
        {releases.map((release) => <ReleaseCard key={release.key} release={release} onOpen={onOpen} />)}
      </div> : <div className="weekly-empty">Nenhum lançamento encontrado para estes dias.</div>}
    {!loading && (data?.seriesError || !data) && <p className="weekly-note">Não foi possível consultar o TVmaze. Tente atualizar.</p>}
    {!loading && data?.movieError && <p className="weekly-note">Não foi possível consultar filmes no TMDB. Confira a chave em configurações.</p>}
    {!tmdbKey && <p className="weekly-note">Para incluir filmes, <button type="button" onClick={onSettings}>conecte o TMDB</button>.</p>}
    <p className="weekly-credit">Datas de séries pelo <a href="https://www.tvmaze.com/" target="_blank" rel="noreferrer">TVmaze</a>
      {tmdbKey && <> e filmes pelo <a href="https://www.themoviedb.org/" target="_blank" rel="noreferrer">TMDB</a></>}.
      As datas podem variar por país e plataforma.</p>
  </section>;
}
