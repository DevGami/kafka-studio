import { useCallback, useRef, useState } from 'react';

export type Toast = { id: number; type: 'success' | 'error' | 'info'; message: string };
export type Notify = (type: Toast['type'], message: string) => void;

const VISIBLE_MS = 3500;

export function useToasts() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const lastId = useRef(0);

  const dismiss = useCallback((id: number) => setToasts((list) => list.filter((t) => t.id !== id)), []);
  const notify: Notify = useCallback((type, message) => {
    const id = ++lastId.current;
    setToasts((list) => [...list, { id, type, message }]);
    setTimeout(() => dismiss(id), VISIBLE_MS);
  }, [dismiss]);

  return { toasts, notify, dismiss };
}
