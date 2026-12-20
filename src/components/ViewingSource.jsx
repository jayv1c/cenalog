import { useState } from 'react';
import { MonitorPlay } from 'lucide-react';

export const VIEWING_SOURCES = [
  'Netflix', 'Cinema', 'Prime Video', 'Disney+', 'Max', 'Apple TV+',
  'Globoplay', 'Paramount+', 'Crunchyroll', 'TV aberta ou por assinatura',
  'DVD / Blu-ray', 'Arquivo pessoal', 'Fonte não oficial / pirataria',
];

export default function ViewingSource({ value = '', onChange }) {
  const [custom, setCustom] = useState(Boolean(value && !VIEWING_SOURCES.includes(value)));
  const [draft, setDraft] = useState(custom ? value : '');
  return <div className="viewing-source">
    <label><MonitorPlay size={15} /> Onde assistiu?
      <select className="input" value={custom ? '__other' : value} onChange={(e) => {
        const next = e.target.value;
        setCustom(next === '__other');
        if (next !== '__other') { setDraft(''); onChange(next); }
      }}>
        <option value="">Não informado</option>
        {VIEWING_SOURCES.map((source) => <option key={source} value={source}>{source}</option>)}
        <option value="__other">Outro</option>
      </select>
    </label>
    {custom && <label>Nome da fonte
      <input className="input" value={draft} maxLength={80} placeholder="Digite o nome"
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => { if (draft.trim()) onChange(draft.trim()); }} />
    </label>}
  </div>;
}
