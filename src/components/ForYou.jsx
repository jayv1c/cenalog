import { useEffect, useRef, useState } from 'react';
import { Film, Sparkles, Tv, RefreshCw } from 'lucide-react';
import { loadRecommendations } from '../api/recommendations';
import { tasteSeeds } from '../store/recommendations';

export default function ForYou({ library, tmdbKey, onOpen, onSettings }) {
  const [data, setData] = useState(null);
  const [status, setStatus] = useState('loading');
  const [refresh, setRefresh] = useState(0);
  const latest = useRef(library);
  latest.current = library;
  const signature = JSON.stringify([tasteSeeds(library).map(({ item, weight }) =>
    [item.id, item.title, item.year, item.genres, weight]), Object.values(library).map((e) => e.meta?.id)]);
  useEffect(() => {
    let active = true;
    setStatus('loading');
    loadRecommendations(latest.current, tmdbKey).then((result) => {
      if (active) { setData(result); setStatus('ready'); }
    }).catch(() => { if (active) setStatus('error'); });
    return () => { active = false; };
  }, [signature, tmdbKey, refresh]);

  return <section className="for-you">
    <div className="weekly-heading">
      <div><div className="section-kicker"><Sparkles size={14} /> PARA VOCÊ</div><h2>Indicações para você</h2></div>
      <button type="button" className="calendar-arrow" aria-label="Atualizar indicações pessoais"
        disabled={status === 'loading'} onClick={() => setRefresh((n) => n + 1)}><RefreshCw size={16} /></button>
    </div>
    <p className="weekly-note">Selecionadas pelos seus títulos assistidos, notas e gêneros.</p>
    {status === 'loading' ? <p className="weekly-note" role="status">Preparando suas indicações…</p>
      : status === 'error' ? <p className="weekly-note" role="status">Não foi possível carregar. Tente atualizar.</p>
      : !data?.hasHistory ? <p className="weekly-note">Registre um título assistido ou dê uma nota para receber indicações.</p>
      : !data.results.length ? <p className="weekly-note">Ainda não encontramos títulos semelhantes disponíveis.</p>
      : ['movie', 'series'].map((type) => {
        const results = data.results.filter((r) => r.item.type === type);
        if (!results.length) return null;
        return <div className="discovery-shelf" key={type}>
          <div className="discovery-heading"><h3>{type === 'movie' ? 'Filmes para você' : 'Séries para você'}</h3></div>
          <div className="release-shelf">{results.map(({ item, reason, genres }) =>
            <button type="button" className="release-card" key={item.id} onClick={() => onOpen(item)}>
              <div className="release-poster">{item.poster ? <img src={item.poster} alt="" loading="lazy" />
                : <div className="release-placeholder">{type === 'movie' ? <Film /> : <Tv />}</div>}</div>
              <strong>{item.title}</strong>
              <span className="recommendation-reason">{reason ? 'Parecido com ' + reason : genres.length ? 'Gêneros: ' + genres.join(', ') : 'Sugestão do catálogo'}</span>
            </button>)}</div>
        </div>;
      })}
    {!tmdbKey && <p className="weekly-note">Para receber filmes e mais opções, <button type="button" onClick={onSettings}>conecte o TMDB</button>.</p>}
    {status === 'ready' && data?.partial && <p className="weekly-note">Parte do catálogo está indisponível no momento.</p>}
  </section>;
}
