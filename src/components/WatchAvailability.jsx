import { useEffect, useState } from 'react';
import { ExternalLink, MapPin, RefreshCw } from 'lucide-react';
import { fetchWatchAvailability } from '../api/catalog';
import { dateLabel } from '../store/dates';

const cache = new Map();
const TTL = 15 * 60 * 1000;

export default function WatchAvailability({ item, tmdbKey, onSettings }) {
  const [state, setState] = useState({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    if (!tmdbKey) { setState({ status: 'no-key' }); return () => { active = false; }; }
    const cacheKey = item.id + ':' + tmdbKey;
    const saved = cache.get(cacheKey);
    if (!attempt && saved && Date.now() - saved.time < TTL) {
      setState({ status: 'ready', data: saved.data });
      return () => { active = false; };
    }
    setState({ status: 'loading' });
    fetchWatchAvailability(item, tmdbKey).then((data) => {
      cache.set(cacheKey, { data, time: Date.now() });
      if (active) setState({ status: 'ready', data });
    }).catch(() => { if (active) setState({ status: 'error' }); });
    return () => { active = false; };
  }, [item.id, item.source, item.externalId, item.type, item.title, item.year, tmdbKey, attempt]);

  const data = state.data;
  return <section className="watch-availability" aria-label="Onde assistir no Brasil">
    <div className="availability-heading"><h3><MapPin size={16} /> Onde assistir no Brasil</h3>
      {tmdbKey && <button type="button" className="availability-refresh" aria-label="Atualizar disponibilidade"
        disabled={state.status === 'loading'} onClick={() => setAttempt((n) => n + 1)}><RefreshCw size={14} /></button>}
    </div>
    {state.status === 'loading' && <p role="status">Consultando disponibilidade…</p>}
    {state.status === 'no-key' && <p>Conecte o TMDB para consultar. <button type="button" className="availability-link" onClick={onSettings}>Abrir configurações</button></p>}
    {state.status === 'error' && <p role="status">Não foi possível consultar a disponibilidade. Tente atualizar.</p>}
    {state.status === 'ready' && <>
      {!data.streamingKnown && <p>Informações de streaming indisponíveis no momento.</p>}
      {data.providers.map(({ label, names }) => <p key={label}><strong>{label}</strong> · {names.join(', ')}</p>)}
      {item.type === 'movie' && (data.recent ? <p><strong>Cinema</strong> · Estreia registrada em {dateLabel(data.recent)}. Confira as sessões locais.</p>
        : data.upcoming ? <p><strong>Cinema</strong> · Estreia prevista em {dateLabel(data.upcoming)}.</p>
        : !data.cinemaKnown ? <p>Informações de cinema indisponíveis no momento.</p> : null)}
      {data.streamingKnown && !data.providers.length && !data.recent && !data.upcoming &&
        <p>Nenhuma opção informada para o Brasil nos dados disponíveis.</p>}
      <p className="availability-credit">Dados de streaming via JustWatch / TMDB.
        {data.link && <> <a href={data.link} target="_blank" rel="noreferrer">Consultar opções <ExternalLink size={12} /></a></>}
      </p>
    </>}
  </section>;
}
