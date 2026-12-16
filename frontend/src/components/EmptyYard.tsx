type Props = { onSetUpExample: () => void; busy: boolean };

/** Shown while the broker has no topics. */
export function EmptyYard({ onSetUpExample, busy }: Props) {
  return (
    <div className="flex min-h-full flex-col justify-between gap-6 pt-8">
      <div className="px-4 sm:px-6">
        <h2 className="max-w-[40ch] font-sign text-4xl leading-[1.05] font-semibold sm:text-5xl">The yard is empty: there are no topics yet</h2>
        <p className="mt-3 max-w-[62ch]">
          A topic is a yard and each of its partitions is a track. Create one at the desk below, or set up the
          example: a topic called orders with 3 partitions, read by the groups analytics and billing.
        </p>
        <button type="button" className="btn-dispatch mt-4" disabled={busy} onClick={onSetUpExample}>
          {busy ? 'Setting up' : 'Set up the example'}
        </button>
      </div>
      <YardDrawing />
    </div>
  );
}

function YardDrawing() {
  return (
    <div className="shrink-0 overflow-hidden" aria-hidden="true">
    <svg viewBox="0 0 2600 190" width="2600" height="190" className="max-w-none">
      <path d="M0 150h2600v40H0z" fill="var(--color-steel-200)" />
      {/* signal box */}
      <path d="M60 84h150v68H60z" fill="var(--color-steel-600)" />
      <path d="M78 106h28v46H78zM128 106h28v22h-28z" fill="var(--color-steel-100)" />
      <path d="M52 40h166v46H52z" fill="var(--color-board)" stroke="var(--color-ink)" strokeWidth="3" />
      <path d="M52 66h166M80 41v44M107 41v44M135 41v44M163 41v44M190 41v44" stroke="var(--color-ink)" strokeWidth="3" />
      <path d="M42 41l22-25h142l22 25z" fill="var(--color-ink)" />
      <path d="M178 4h12v14h-12z" fill="var(--color-ink)" />
      <path d="M218 86h26l44 66M218 86v66" stroke="var(--color-ink)" strokeWidth="4" fill="none" />
      <path d="M244 64v22M288 130v22M244 64l44 66" stroke="var(--color-ink)" strokeWidth="2.5" fill="none" />
      {/* signal at stop */}
      <path d="M402 20h7v132h-7z" fill="var(--color-ink)" />
      <path d="M350 28h62v16h-62z" fill="var(--color-signal)" />
      <path d="M359 28h7v16h-7z" fill="var(--color-board)" />
      {/* track with a buffer stop */}
      <path d="M470 124h18v22h-18z" fill="var(--color-signal)" />
      <path d="M482 130v30M484 132l30 28" stroke="var(--color-ink)" strokeWidth="5" />
      {Array.from({ length: 107 }, (_, i) => <path key={i} d={`M${476 + i * 20} 164h11v7h-11z`} fill="var(--color-steel-600)" />)}
      <path d="M466 159h2134v5H466z" fill="var(--color-ink)" />
    </svg>
    </div>
  );
}
