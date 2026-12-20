import { useState, useRef } from 'react';
import { X, Download, Upload, KeyRound } from 'lucide-react';
import { useDialogAccessibility } from './useDialogAccessibility';

export default function SettingsModal({ open, tmdbKey, onSaveKey, onExport, onImport, onClose }) {
  const [draftKey, setDraftKey] = useState(tmdbKey || '');
  const [error, setError] = useState('');
  const fileRef = useRef(null);
  const dialogRef = useDialogAccessibility(open, onClose);

  if (!open) return null;

  const handleSave = (e) => {
    e.preventDefault();
    onSaveKey(draftKey.trim());
    onClose();
  };

  const handleFile = async (e) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      if (!window.confirm('Restaurar este backup substituirá o diário atual. Deseja continuar?')) return;
      onImport(text);
      onClose();
    } catch (err) {
      setError(err.message || 'Erro ao importar arquivo JSON.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div
      className="modal-backdrop"
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Configurações"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-shell narrow">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 20px',
            borderBottom: '1px solid var(--border)',
          }}
        >
          <h3 style={{ fontSize: 16 }}>Configurações & Backup</h3>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Fechar">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <label style={{ fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
              <KeyRound size={14} color="var(--accent)" />
              Chave da API do TMDB (Opcional, gratuita)
            </label>
            <input
              type="password"
              className="input"
              placeholder="Cole sua API Key v3 ou Read Access Token v4..."
              value={draftKey}
              onChange={(e) => setDraftKey(e.target.value)}
            />
            <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Sem chave, o app usa automaticamente a API aberta do <strong>TVmaze</strong> (séries online com capas reais). Com uma chave gratuita do <strong>themoviedb.org</strong>, você libera também <strong>filmes</strong>, tendências e sinopses em português.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
              {tmdbKey && (
                <button
                  type="button"
                  className="btn btn-danger-ghost"
                  onClick={() => {
                    setDraftKey('');
                    onSaveKey('');
                    onClose();
                  }}
                >
                  Usar só TVmaze
                </button>
              )}
              <button type="submit" className="btn btn-primary">
                Salvar chave
              </button>
            </div>
          </form>

          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h4 style={{ fontSize: 13 }}>Seu histórico nunca mais se perde</h4>
            <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Exporte ou restaure todos os seus episódios vistos, notas e comentários em um arquivo JSON local.
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn" onClick={onExport}>
                <Download size={14} /> Exportar backup (.json)
              </button>
              <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
                <Upload size={14} /> Importar backup
              </button>
              <input ref={fileRef} type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={handleFile} />
            </div>
            {error && <p style={{ fontSize: 12, color: 'var(--danger)' }}>{error}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
