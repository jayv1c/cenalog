import { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Film, Tv, Trash2 } from 'lucide-react';
import { localDate, validDate, dateLabel } from '../store/dates';
import DateEditButton from './DateEditButton';

function makeRecords(library, filter) {
  const records = [];
  Object.values(library).forEach((entry) => {
    const meta = entry.meta;
    if (!meta || (filter !== 'all' && meta.type !== filter)) return;
    if (meta.type === 'movie' && entry.watched) {
      records.push({ key: meta.id, meta, source: entry.viewingSource, date: validDate(entry.watchedAt) ? entry.watchedAt : null });
    }
    if (meta.type === 'movie' && entry.movieInProgress) {
      records.push({ key: meta.id + '-partial', meta, source: entry.viewingSource, subtitle: 'Filme · Parcial', date: validDate(entry.progressAt) ? entry.progressAt : null });
    }
    if (meta.type === 'series') {
      Object.entries(entry.seasonRecords || {}).forEach(([season, data]) => {
        Object.entries(data.episodes || {}).forEach(([number, episode]) => {
          if (!episode.watched && !(episode.progressMinutes > 0)) return;
          const ep = meta.seasons?.find((s) => String(s.number) === season)?.episodes?.find((e) => String(e.number) === number);
          records.push({
            key: `${meta.id}-${season}-${number}`, meta, season, number, source: episode.viewingSource,
            subtitle: `T${season} · E${number}${ep?.title ? ` — ${ep.title}` : ''}${!episode.watched ? ' · Parcial' : ''}`,
            date: validDate(episode.watched ? episode.watchedAt : episode.progressAt) ? (episode.watched ? episode.watchedAt : episode.progressAt) : null,
          });
        });
      });
    }
    (entry.viewingSessions || []).forEach((session) => {
      records.push({ key: session.id, meta, sessionId: session.id, season: session.season, number: session.episode, source: session.source,
        subtitle: `${session.season != null ? `T${session.season} · E${session.episode} · ` : 'Filme · '}Sessão · ${session.minutes} min`,
        date: validDate(session.date) ? session.date : null });
    });
  });
  return records.sort((a, b) => (b.date || '').localeCompare(a.date || '') || a.meta.title.localeCompare(b.meta.title));
}

function RecordRow({ record, onDateChange, onOpen, onDelete, onSessionDate }) {
  const isMovie = record.meta.type === 'movie';
  return <div className="diary-record">
    <div className="record-icon">{isMovie ? <Film size={19} /> : <Tv size={19} />}</div>
    <button type="button" className="record-title" onClick={() => onOpen(record.meta)}>
      <strong>{record.meta.title}</strong>
      <span>{record.subtitle || (isMovie ? 'Filme' : '')}{record.source ? ' · ' + record.source : ''}</span>
    </button>
    <DateEditButton value={record.date} title={record.meta.title}
      onChange={(date) => record.sessionId ? onSessionDate(record.meta.id, record.sessionId, date) : onDateChange(record.meta.id, date, record.season, record.number)} />
    <button type="button" className="delete-record" aria-label={`Excluir ${record.meta.title}${record.subtitle ? ' ' + record.subtitle : ''}`}
      title="Excluir registro" onClick={() => onDelete(record)}><Trash2 size={18} /></button>
  </div>;
}

export default function DiaryCalendar({ library, filter, onDateChange, onOpen, onDelete, onSessionDate }) {
  const today = localDate();
  const [selected, setSelected] = useState(today);
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1, 12);
  });
  const records = useMemo(() => makeRecords(library, filter), [library, filter]);
  const byDate = useMemo(() => {
    const result = {};
    records.forEach((record) => {
      if (record.date) (result[record.date] ||= []).push(record);
    });
    return result;
  }, [records]);
  const undated = records.filter((record) => !record.date);
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const offset = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
  const days = new Date(year, monthIndex + 1, 0).getDate();
  const cells = Math.ceil((offset + days) / 7) * 7;
  const formattedMonth = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(month);
  const monthName = formattedMonth.charAt(0).toLocaleUpperCase('pt-BR') + formattedMonth.slice(1);
  const moveMonth = (delta) => {
    const next = new Date(year, monthIndex + delta, 1, 12);
    setMonth(next);
    setSelected(localDate(next));
  };
  const goToday = () => {
    const now = new Date();
    setMonth(new Date(now.getFullYear(), now.getMonth(), 1, 12));
    setSelected(today);
  };
  const changeDate = (id, date, season, number) => {
    onDateChange(id, date, season, number);
    selectDate(date);
  };
  const selectDate = (date) => {
    const next = new Date(date + 'T12:00:00');
    setMonth(new Date(next.getFullYear(), next.getMonth(), 1, 12));
    setSelected(date);
  };
  const changeSessionDate = (id, sessionId, date) => {
    onSessionDate(id, sessionId, date);
    selectDate(date);
  };
  const dayRecords = byDate[selected] || [];
  return <div className="diary-calendar-layout">
    <section className="calendar-panel" aria-label="Calendário de visualizações">
      <div className="calendar-header">
        <div><div className="section-kicker"><CalendarDays size={13} /> MEU DIÁRIO</div><h2 className="month-name">{monthName}</h2></div>
        <div className="calendar-actions">
          <button type="button" className="btn" onClick={goToday}>Hoje</button>
          <button type="button" className="calendar-arrow" aria-label="Mês anterior" onClick={() => moveMonth(-1)}><ChevronLeft size={18} /></button>
          <button type="button" className="calendar-arrow" aria-label="Próximo mês" onClick={() => moveMonth(1)}><ChevronRight size={18} /></button>
        </div>
      </div>
      <div className="calendar-grid">
        {['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((day) => <div className="weekday" key={day}>{day}</div>)}
        {Array.from({ length: cells }, (_, index) => {
          const day = index - offset + 1;
          if (day < 1 || day > days) return <div className="calendar-blank" key={index} />;
          const date = localDate(new Date(year, monthIndex, day, 12));
          const entries = byDate[date] || [];
          const movies = entries.filter((entry) => entry.meta.type === 'movie').length;
          const episodes = entries.length - movies;
          return <button type="button" key={index}
            className={`calendar-day ${date === selected ? 'chosen' : ''} ${date === today ? 'today' : ''}`}
            aria-pressed={date === selected}
            aria-label={`${dateLabel(date)}, ${movies} filmes, ${episodes} episódios`}
            onClick={() => setSelected(date)}>
            <span>{day}</span>
            <span className="day-dots">
              {movies > 0 && <i className="movie-dot" />}
              {episodes > 0 && <i className="episode-dot" />}
            </span>
          </button>;
        })}
      </div>
      <div className="calendar-legend"><span><i className="movie-dot" /> Filmes</span><span><i className="episode-dot" /> Episódios</span></div>
    </section>
    <section className="calendar-records">
      <h3>Assistidos em {dateLabel(selected)}</h3>
      {dayRecords.length ? dayRecords.map((record) =>
        <RecordRow key={record.key} record={record} onDateChange={changeDate} onOpen={onOpen} onDelete={onDelete} onSessionDate={changeSessionDate} />
      ) : <p className="muted">Nenhum filme ou episódio registrado neste dia.</p>}
    </section>
    {undated.length > 0 && <section className="calendar-records">
      <h3>Registros sem data</h3>
      <p className="muted">Escolha a data em que assistiu para incluir estes registros no calendário.</p>
      {undated.map((record) => <RecordRow key={record.key} record={record} onDateChange={changeDate} onOpen={onOpen} onDelete={onDelete} onSessionDate={changeSessionDate} />)}
    </section>}
  </div>;
}
