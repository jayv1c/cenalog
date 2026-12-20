import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useDialogAccessibility } from './useDialogAccessibility';

export default function DeleteConfirm({ target, onCancel, onConfirm }) {
  const [scope, setScope] = useState(target.sessionId ? 'session' : target.season != null ? 'episode' : 'title');
  const dialogRef = useDialogAccessibility(true, onCancel);
  const episode = target.season != null && !target.sessionId;
  return <div ref={dialogRef} className="modal-backdrop top-layer delete-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onCancel(); }}>
    <div className="modal-shell narrow delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="delete-heading" aria-describedby="delete-description">
      <div className="delete-heading"><Trash2 size={20} /><h2 id="delete-heading">Excluir registro?</h2></div>
      <p id="delete-description">{target.meta.title}{episode ? ` · T${target.season}E${target.number}` : ''}</p>
      {episode && <fieldset className="delete-options">
        <legend>O que deseja excluir?</legend>
        <label><input type="radio" name="delete-scope" checked={scope === 'episode'} onChange={() => setScope('episode')} /> Apenas este episódio</label>
        <label><input type="radio" name="delete-scope" checked={scope === 'title'} onChange={() => setScope('title')} /> A série inteira</label>
      </fieldset>}
      <p className="muted">{scope === 'session' ? 'Apenas esta sessão será apagada.' : scope === 'episode' ? 'O progresso, as sessões, a nota e o comentário deste episódio serão apagados.' : 'Todo o progresso, as notas e as anotações deste título serão apagados.'}</p>
      <div className="delete-actions">
        <button type="button" className="btn" onClick={onCancel}>Cancelar</button>
        <button type="button" className="btn delete-confirm-button" onClick={() => onConfirm(scope)}><Trash2 size={15} /> Excluir</button>
      </div>
    </div>
  </div>;
}
