import { useState } from 'react';
import ViewingSource from './ViewingSource';

export default function MovieProgress({ item, entry, onSave, onClear, onSourceChange }) {
  const runtime = Math.max(1, Number(item.runtime) || 120);
  const savedMode = entry?.watched ? 'complete' : entry?.movieInProgress ? 'partial' : '';
  const [mode, setMode] = useState(savedMode);
  const [minutes, setMinutes] = useState(entry?.movieProgressMinutes || 0);
  const [source, setSource] = useState(entry?.viewingSource || '');
  const choose = (next) => {
    if (mode !== next) { setMode(next); return; }
    if (savedMode === next) { onClear(item.id); setMode(''); }
    else setMode(savedMode);
  };
  const valid = minutes !== '' && Number.isInteger(Number(minutes)) && Number(minutes) >= 0 && Number(minutes) < runtime;
  return <section className="movie-progress">
    <strong>Seu progresso no filme</strong>
    <div className="pill-group">
      <button type="button" className={`pill-btn ${mode === 'complete' ? 'active' : ''}`} aria-pressed={mode === 'complete'} onClick={() => choose('complete')}>Assisti completo</button>
      <button type="button" className={`pill-btn ${mode === 'partial' ? 'active' : ''}`} aria-pressed={mode === 'partial'} onClick={() => choose('partial')}>Assisti parcialmente</button>
    </div>
    {mode === 'partial' && <label className="watched-date-field">
      <span>Até qual minuto você assistiu? (de {runtime} min)</span>
      <input className="input" type="number" min="0" max={runtime - 1} step="1" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
    </label>}
    {mode && <ViewingSource value={source} onChange={(value) => {
      setSource(value);
      if (savedMode === mode) onSourceChange(item.id, value);
    }} />}
    {mode && <button type="button" className="btn btn-primary" disabled={mode === 'partial' && !valid}
      onClick={() => onSave(item, mode === 'complete' ? runtime : Number(minutes), source)}>Salvar progresso</button>}
  </section>;
}
