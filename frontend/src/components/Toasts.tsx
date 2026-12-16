import type { Toast } from '../hooks/useToasts';

const EDGE: Record<Toast['type'], string> = {
  success: 'border-l-clear', error: 'border-l-signal', info: 'border-l-steel-600',
};

export function Toasts({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: number) => void }) {
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-3 top-2 z-50 mx-auto flex max-w-lg flex-col gap-2">
      {toasts.map((t) => (
        <div key={t.id} role={t.type === 'error' ? 'alert' : undefined} className={`toast ${EDGE[t.type]}`}>
          <span className="min-w-0 py-2 break-words">{t.message}</span>
          <button type="button" className="btn-text -mr-3 shrink-0" onClick={() => onDismiss(t.id)}>Dismiss</button>
        </div>
      ))}
    </div>
  );
}
