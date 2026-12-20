import { useState } from 'react';

export default function MovieProgress({ item, entry, onSave }) {
  const runtime = Math.max(1, Number(item.runtime) || 120);
  const [mode, setMode] = useState(entry?.watched ? 'complete' : entry?.movieInProgress ? 'partial' : '');
  const [minutes, setMinutes] = useState(entry?.movieProgressMinutes || 0);
  const valid = minutes !== '' && Number.isInteger(Number(minutes)) && Number(minutes) >= 0 && Number(minutes) < runtime;
  return <section className="movie-progress">
    <strong>Seu progresso no filme</strong>
    <div className="pill-group">
      <button type="button" className={`pill-btn ${mode === 'complete' ? 'active' : ''}`} aria-pressed={mode === 'complete'} onClick={() => setMode('complete')}>Assisti completo</button>
      <button type="button" className={`pill-btn ${mode === 'partial' ? 'active' : ''}`} aria-pressed={mode === 'partial'} onClick={() => setMode('partial')}>Assisti parcialmente</button>
    </div>
    {mode === 'partial' && <label className="watched-date-field">
      <span>Até qual minuto você assistiu? (de {runtime} min)</span>
      <input className="input" type="number" min="0" max={runtime - 1} step="1" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
    </label>}
    {mode && <button type="button" className="btn btn-primary" disabled={mode === 'partial' && !valid}
      onClick={() => onSave(item, mode === 'complete' ? runtime : Number(minutes))}>Salvar progresso</button>}
  </section>;
}
