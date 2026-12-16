import { useEffect, useRef } from 'react';

export type Confirmation = { title: string; detail: string; action: string; onConfirm: () => void };

/** Asks before anything that cannot be undone. */
export function ConfirmDialog({ title, detail, action, onConfirm, onClose }: Confirmation & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog ref={dialog} aria-labelledby="confirm-title" className="confirm" onCancel={onClose}>
      <h2 id="confirm-title" className="font-sign text-2xl leading-tight font-bold">{title}</h2>
      <p className="mt-2">{detail}</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" className="btn" onClick={onClose}>Cancel</button>
        <button type="button" className="btn-dispatch" onClick={() => { onConfirm(); onClose(); }}>{action}</button>
      </div>
    </dialog>
  );
}
