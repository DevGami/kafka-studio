import { useState } from 'react';
import type { Wagon as WagonData } from '../lib/log';

const ARRIVAL_WINDOW_MS = 1000;
const COLOURS = 8;

const colourOf = (index: number) => `var(--color-wagon-${(index % COLOURS) + 1})`;

/** Keyed messages ride in a painted van, messages without a key in a plain open wagon. */
export function WagonDrawing({ colour }: { colour: string | null }) {
  return (
    <svg viewBox="0 0 96 66" width="96" height="66" aria-hidden="true" className="absolute inset-0">
      <path d="M0 48h6v3H0zM90 48h6v3h-6z" fill="var(--color-ink)" />
      {colour ? (
        <>
          <path d="M5 9Q48-1 91 9v3H5z" fill="var(--color-ink)" />
          <path d="M7 11h82v35H7z" fill={colour} />
          <path d="M11.5 11v35M84.5 11v35" stroke="#fff" strokeOpacity=".35" strokeWidth="1.5" />
        </>
      ) : (
        <>
          <path d="M11 13l9-5 11 3 13-6 14 5 12-4 15 7z" fill="var(--color-steel-600)" />
          <path d="M6 12h84l-3 34H9z" fill="#fff" stroke="var(--color-ink)" strokeWidth="1.5" />
        </>
      )}
      <path d="M5 46h86v5H5z" fill="var(--color-ink)" />
      {[23, 73].map((x) => (
        <g key={x}>
          <circle cx={x} cy="56" r="8" fill="var(--color-ink)" />
          <circle cx={x} cy="56" r="3.5" fill="var(--color-steel-300)" />
        </g>
      ))}
    </svg>
  );
}

type Props = {
  wagon: WagonData;
  colourIndex: number;
  partition: number;
  selected: boolean;
  /** Not read by the group chosen in the filter. */
  faded: boolean;
  tabbable: boolean;
  onFocus: () => void;
  onOpen: (opener: HTMLElement) => void;
};

export function Wagon({ wagon, colourIndex, partition, selected, faded, tabbable, onFocus, onOpen }: Props) {
  // Wagons that come back when a filter changes are already standing there, so only new ones roll in.
  const [arriving] = useState(() => Date.now() - wagon.seenAt < ARRIVAL_WINDOW_MS);
  const colour = wagon.key ? colourOf(colourIndex) : null;

  return (
    <button
      type="button"
      data-wagon={wagon.offset}
      tabIndex={tabbable ? 0 : -1}
      aria-pressed={selected}
      aria-label={`Offset ${wagon.offset}, partition ${partition}, ${wagon.key ? `key ${wagon.key}` : 'no key'}`}
      onFocus={onFocus}
      onClick={(event) => onOpen(event.currentTarget)}
      className={`wagon ${arriving ? 'wagon-arriving' : ''} ${faded ? 'wagon-faded' : ''} ${colour ? 'text-white' : 'text-ink'}`}
    >
      <WagonDrawing colour={colour} />
      <span className="relative font-sign text-[20px] leading-[16px] font-bold tabular-nums">{wagon.offset}</span>
      <span className="relative max-w-[74px] truncate font-sign text-sm leading-[14px] font-medium">
        {wagon.key || 'no key'}
      </span>
    </button>
  );
}

export function KeySwatch({ colourIndex }: { colourIndex: number }) {
  return <span aria-hidden="true" className="inline-block size-4 shrink-0" style={{ background: colourOf(colourIndex) }} />;
}
