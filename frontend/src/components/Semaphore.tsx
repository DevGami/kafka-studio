/** A railway signal: the arm is level for stop and raised for clear. */
export function Semaphore({ clear }: { clear: boolean }) {
  return (
    <svg viewBox="0 0 44 44" width="44" height="44" aria-hidden="true" className="shrink-0">
      <path d="M33 6h4v38h-4z" fill="var(--color-board)" />
      <path d="M28 41h14v3H28z" fill="var(--color-board)" />
      <g className="semaphore-arm" style={{ transform: clear ? 'rotate(38deg)' : 'none' }}>
        <path d="M6 17h31v9H6z" fill="var(--color-signal)" stroke="var(--color-board)" strokeWidth="1.5" />
        <path d="M11 17.7h4v7.6h-4z" fill="var(--color-board)" />
      </g>
      <circle cx="35" cy="22" r="3" fill="var(--color-ink)" stroke="var(--color-board)" strokeWidth="1.5" />
    </svg>
  );
}
