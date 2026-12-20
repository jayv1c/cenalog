import { useEffect, useRef, useState } from 'react';

export default function AutoSaveNote({ value = '', onSave, multiline = false, placeholder }) {
  const [draft, setDraft] = useState(value);
  const field = useRef(null);
  const pending = useRef(null);
  const save = useRef(onSave);
  useEffect(() => { save.current = onSave; }, [onSave]);
  useEffect(() => () => {
    if (pending.current !== null) save.current(pending.current);
  }, []);
  useEffect(() => {
    if (document.activeElement !== field.current) setDraft(value || '');
  }, [value]);
  const props = {
    ref: field, className: multiline ? 'textarea' : 'input', placeholder,
    'aria-label': placeholder, value: draft, onChange: (e) => { pending.current = e.target.value; setDraft(e.target.value); },
    onBlur: () => {
      if (draft !== (value || '')) onSave(draft);
      pending.current = null;
    },
  };
  return <div className="autosave-note">
    {multiline ? <textarea rows={4} {...props} /> : <input type="text" {...props} />}
    <small>Salva ao sair do campo</small>
  </div>;
}
