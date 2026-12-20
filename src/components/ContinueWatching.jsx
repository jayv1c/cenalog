import { Play, Film, Tv, Check } from 'lucide-react';
import { getSeriesProgress } from '../store/useLibrary';

export default function ContinueWatching({ library, onOpen, onEpisode }) {
  const entries = Object.values(library).filter((entry) => {
    if (entry.meta?.type === 'movie') return entry.movieInProgress && !entry.watched;
    return entry.meta?.type === 'series' && getSeriesProgress(entry).inProgress;
  }).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  if (!entries.length) return null;
  return <section className="continue-section">
    <div className="continue-heading"><Play size={18} /><h2>Continuar assistindo</h2></div>
    <div className="continue-grid">{entries.map((entry) => {
      const meta = entry.meta;
      const movie = meta.type === 'movie';
      const progress = movie ? null : getSeriesProgress(entry);
      const runtime = Math.max(1, Number(meta.runtime) || 120);
      const minutes = entry.movieProgressMinutes || 0;
      const pct = movie ? Math.min(100, Math.round(minutes / runtime * 100)) : progress.pct;
      const next = progress?.nextEp;
      return <article className="continue-card" key={meta.id}>
        <button className="continue-poster" type="button" onClick={() => onOpen(meta)} aria-label={`Abrir ${meta.title}`}>
          {meta.poster ? <img src={meta.poster} alt="" /> : movie ? <Film size={24} /> : <Tv size={24} />}
        </button>
        <div className="continue-info">
          <button type="button" className="list-title-btn" onClick={() => onOpen(meta)}>{meta.title}</button>
          <p>{movie ? `Filme · ${minutes}/${runtime} min` : `Série · ${progress.watchedEps}/${progress.totalEps} episódios`}</p>
          <div className="progress-track" role="progressbar" aria-label="Progresso" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div className="progress-fill" style={{ width: `${pct}%` }} />
          </div>
          {next && <p>{next.minutes ? 'Em andamento' : 'Próximo'} · T{next.season}E{next.episode.number}{next.minutes ? ` · ${next.minutes} min` : ''}</p>}
          <div className="continue-actions">
            {next && <button type="button" className="btn btn-primary" onClick={() => onEpisode(meta, next.season, next.episode.number)}><Check size={14} /> Marcar visto</button>}
            <button type="button" className="btn" onClick={() => onOpen(meta)}>{movie ? 'Editar progresso' : 'Ver série'}</button>
          </div>
        </div>
      </article>;
    })}</div>
  </section>;
}
