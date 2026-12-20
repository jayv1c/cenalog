import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarDays, Check, X } from 'lucide-react';
import { dateLabel, localDate, validDate } from '../store/dates';

export default function DateEditButton({ value, title, onChange }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const wrapper = useRef(null);
  const trigger = useRef(null);
  const popover = useRef(null);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  useEffect(() => {
    if (!open) return;
    const place = () => {
      const rect = trigger.current?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.min(230, window.innerWidth - 16);
      const height = popover.current?.offsetHeight || 145;
      setPosition({
        left: Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8)),
        top: rect.bottom + height + 8 <= window.innerHeight ? rect.bottom + 6 : Math.max(8, rect.top - height - 6),
        width,
      });
    };
    const outside = (event) => {
      if (!wrapper.current?.contains(event.target) && !popover.current?.contains(event.target)) setOpen(false);
    };
    const escape = (event) => {
      if (event.key === 'Escape') { event.stopImmediatePropagation(); setOpen(false); trigger.current?.focus(); }
    };
    place();
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape, true);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape, true);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open]);
  return <div className="date-edit-wrap" ref={wrapper}>
    <button type="button" ref={trigger} className={`date-edit-trigger ${!validDate(value) ? 'missing-date' : ''}`}
      aria-label={`Editar data de ${title}`} aria-expanded={open}
      title={validDate(value) ? `Data assistida: ${dateLabel(value)}` : 'Adicionar data assistida'}
      onClick={() => { setDraft(validDate(value) ? value : localDate()); setOpen((v) => !v); }}>
      <CalendarDays size={19} />
    </button>
    {open && createPortal(<form ref={popover} className="date-popover" style={{ position: 'fixed', right: 'auto', bottom: 'auto', ...position }} onSubmit={(event) => {
      event.preventDefault();
      if (!validDate(draft) || draft > localDate()) return;
      onChange(draft);
      setOpen(false);
      trigger.current?.focus();
    }}>
      <label>Data em que assistiu
        <input autoFocus type="date" className="input" value={draft} max={localDate()} required onChange={(e) => setDraft(e.target.value)} />
      </label>
      <div className="date-popover-actions">
        <button type="button" className="calendar-arrow" aria-label="Cancelar edição" onClick={() => { setOpen(false); trigger.current?.focus(); }}><X size={16} /></button>
        <button type="submit" className="btn btn-primary" disabled={!validDate(draft) || draft > localDate()}><Check size={15} /> Salvar</button>
      </div>
    </form>, document.body)}
  </div>;
}
