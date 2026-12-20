import { useState } from 'react';
import { MonitorPlay, Pencil, X } from 'lucide-react';

export const VIEWING_SOURCES = [
  'Netflix', 'Cinema', 'Prime Video', 'Disney+', 'Max', 'Apple TV+',
  'Globoplay', 'Paramount+', 'Crunchyroll', 'TV aberta ou por assinatura',
  'DVD / Blu-ray', 'Arquivo pessoal', 'Fonte não oficial / pirataria',
];

export default function ViewingSource({ value = '', onChange }) {
  const [custom, setCustom] = useState(Boolean(value && !VIEWING_SOURCES.includes(value)));
  const [draft, setDraft] = useState(custom ? value : '');
  const [editing, setEditing] = useState(false);
  const clear = () => { setCustom(false); setEditing(false); setDraft(''); onChange(''); };
  return <div className="viewing-source">
    {value && !custom && !editing ? <div className="source-selection">
      <span className="source-label"><MonitorPlay size={15} /> Onde assistiu?</span>
      <span className="source-control">
        <button type="button" className="pill-btn active" aria-pressed="true" onClick={clear}
          title="Desativar meio de assistir">{value} <X size={14} /></button>
        <button type="button" className="source-clear" aria-label="Alterar meio de assistir" onClick={() => setEditing(true)}><Pencil size={15} /></button>
      </span>
    </div> : <label><span className="source-label"><MonitorPlay size={15} /> Onde assistiu?</span>
      <span className="source-control">
      <select className="input" value={custom ? '__other' : value} onChange={(e) => {
        const next = e.target.value;
        setEditing(false);
        setCustom(next === '__other');
        if (next === '__other') { setDraft(''); onChange(''); }
        else { setDraft(''); onChange(next); }
      }}>
        <option value="">Não informado</option>
        {VIEWING_SOURCES.map((source) => <option key={source} value={source}>{source}</option>)}
        <option value="__other">Outro</option>
      </select>
      </span>
    </label>}
    {custom && <label>Nome da fonte
      <input className="input" value={draft} maxLength={80} placeholder="Digite o nome"
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => { if (draft.trim()) onChange(draft.trim()); }} />
    </label>}
    {(custom || editing) && <button type="button" className="source-clear" onClick={clear}
      aria-label="Desativar meio de assistir" title="Desativar meio de assistir"><X size={16} /></button>}
  </div>;
}
