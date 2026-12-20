import { useState } from 'react';
import { Clock } from 'lucide-react';

export default function EpisodeProgress({ value = 0, runtime = 45, onSave }) {
  const [minutes, setMinutes] = useState(value || 0);
  const limit = Math.max(1, Number(runtime) || 45);
  const valid = minutes !== '' && Number.isInteger(Number(minutes)) && Number(minutes) >= 0 && Number(minutes) < limit;
  return <details className="episode-progress">
    <summary><Clock size={15} /> {value > 0 ? `Assistido parcialmente · ${value} min` : 'Assistir parcialmente'}</summary>
    <div className="episode-progress-form">
      <label>Até qual minuto? <input className="input" type="number" min="0" max={limit - 1} step="1" value={minutes} onChange={(e) => setMinutes(e.target.value)} /></label>
      <span>De {limit} min</span>
      <button type="button" className="btn btn-primary" disabled={!valid} onClick={(e) => {
        onSave(Number(minutes));
        e.currentTarget.closest('details').open = false;
      }}>Salvar</button>
    </div>
  </details>;
}
