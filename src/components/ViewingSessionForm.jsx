import { useState } from 'react';
import { localDate, validDate } from '../store/dates';
import DateEditButton from './DateEditButton';
import ViewingSource from './ViewingSource';

export default function ViewingSessionForm({ runtime, onSave }) {
  const [date, setDate] = useState(localDate());
  const [minutes, setMinutes] = useState(runtime || 45);
  const [source, setSource] = useState('');
  const [sessionNumber, setSessionNumber] = useState(0);
  const limit = runtime || 45;
  const valid = validDate(date) && date <= localDate() && Number.isInteger(Number(minutes)) && Number(minutes) > 0 && Number(minutes) <= limit;
  return <details className="session-form">
    <summary>Registrar sessão adicional / reassistir</summary>
    <div className="session-fields">
      <small>Registra tempo extra no calendário sem alterar o ponto em que você parou.</small>
      <div className="session-date"><span>Data da sessão</span><DateEditButton value={date} title="sessão" onChange={setDate} /></div>
      <label>Minutos nesta sessão <input className="input" type="number" min="1" max={limit} step="1" value={minutes} onChange={(e) => setMinutes(e.target.value)} /></label>
      <ViewingSource key={sessionNumber} value={source} onChange={setSource} />
      <button type="button" className="btn btn-primary" disabled={!valid} onClick={(e) => {
        onSave({ date, minutes: Number(minutes), source });
        setSource('');
        setSessionNumber((n) => n + 1);
        e.currentTarget.closest('details').open = false;
      }}>Salvar sessão</button>
    </div>
  </details>;
}
