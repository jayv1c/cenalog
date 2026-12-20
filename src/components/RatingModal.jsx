import { useState } from 'react';
import { X } from 'lucide-react';
import { useDialogAccessibility } from './useDialogAccessibility';

export default function RatingModal({ open, title, subtitle, initialValue, onSave, onClear, onClose }) {
  const [selected, setSelected] = useState(initialValue);
  const [hovered, setHovered] = useState(null);
  const dialogRef = useDialogAccessibility(open, onClose);

  if (!open) return null;

  const displayValue = hovered !== null ? hovered : selected;

  return (
    <div
      className="modal-backdrop top-layer"
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Avaliar ${title}`}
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
          <span style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--amber)' }}>
            Avaliar (0 a 10)
          </span>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Fechar">
            <X size={16} />
          </button>
        </div>

        <div className="rating-modal-body">
          <div>
            <h3 style={{ fontSize: 18 }}>{title}</h3>
            {subtitle && (
              <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>{subtitle}</p>
            )}
          </div>

          <div className="rating-big-score tabular">
            <strong>{displayValue !== null && displayValue !== undefined ? Number(displayValue).toFixed(1) : '0.0'}</strong>
            <span>/ 10</span>
          </div>

          <div className="stars-row" onMouseLeave={() => setHovered(null)}>
            {Array.from({ length: 10 }, (_, idx) => {
              const starNum = idx + 1;
              const val = displayValue ?? 0;
              const fillPct = val >= starNum ? 100 : val >= starNum - 0.5 ? 50 : 0;
              const gradId = `imdb-star-grad-${starNum}`;

              return (
                <div key={starNum} className="star-slot">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <defs>
                      <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset={`${fillPct}%`} stopColor="var(--amber)" />
                        <stop offset={`${fillPct}%`} stopColor="var(--border-strong)" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M12 2.2l2.92 5.92 6.53.95-4.72 4.6 1.11 6.5L12 17.1l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.2z"
                      fill={`url(#${gradId})`}
                    />
                  </svg>
                  <button
                    type="button"
                    className="star-half-hit left"
                    title={`Nota ${(starNum - 0.5).toFixed(1)}`}
                    onMouseEnter={() => setHovered(starNum - 0.5)}
                    onClick={() => setSelected(starNum - 0.5)}
                    aria-label={`Nota ${(starNum - 0.5).toFixed(1)}`}
                  />
                  <button
                    type="button"
                    className="star-half-hit right"
                    title={`Nota ${starNum.toFixed(1)}`}
                    onMouseEnter={() => setHovered(starNum)}
                    onClick={() => setSelected(starNum)}
                    aria-label={`Nota ${starNum.toFixed(1)}`}
                  />
                </div>
              );
            })}
          </div>

          <p style={{ fontSize: 12, color: 'var(--text-subtle)', maxWidth: 340 }}>
            Metade esquerda = nota fracionada (ex: <strong>7.5</strong>). Metade direita = nota inteira (ex: <strong>8.0</strong>).
          </p>

          <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
            <button type="button" className="btn btn-danger-ghost" onClick={onClear}>
              Remover nota
            </button>
            <button type="button" className="btn btn-amber" onClick={() => onSave(selected ?? 0)}>
              Confirmar nota
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
