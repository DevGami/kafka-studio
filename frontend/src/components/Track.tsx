import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { unreadCount, type Group, type LogState, type Track as TrackData, type Wagon as WagonData } from '../lib/log';
import { layoutTrack, positionAfter, readRuns, WAGON_WIDTH, type Piece, type Tunnel } from '../lib/layout';
import { count } from '../lib/messages';
import { Wagon } from './Wagon';

type Props = {
  topic: string;
  partition: number;
  track: TrackData;
  groups: Group[];
  keyColours: LogState['keyColours'];
  follow: boolean;
  fadeUnreadBy: string;
  selectedOffset: number | null;
  onOpen: (wagon: WagonData, opener: HTMLElement) => void;
};

export function Track({
  topic, partition, track, groups, keyColours, follow, fadeUnreadBy, selectedOffset, onOpen,
}: Props) {
  const { pieces, tail } = layoutTrack(track);
  const scroller = useRef<HTMLDivElement>(null);
  const [cursor, setCursor] = useState<number | null>(null);

  useEffect(() => {
    if (!follow) return;
    const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    scroller.current?.scrollTo({ left: scroller.current.scrollWidth, behavior: smooth ? 'smooth' : 'auto' });
  }, [tail, follow]);

  // Opening the details narrows the diagram, so bring the chosen wagon back into sight.
  useEffect(() => {
    if (selectedOffset === null) return;
    scroller.current?.querySelector(`[data-wagon="${selectedOffset}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [selectedOffset]);

  // One tab stop per track; the arrow keys walk along the wagons.
  const offsets = track.wagons.map((w) => w.offset);
  const tabStop = cursor !== null && offsets.includes(cursor) ? cursor : offsets.at(-1);
  const walk = (event: KeyboardEvent) => {
    const at = offsets.indexOf(tabStop ?? -1);
    const target = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: offsets.length - 1 }[event.key];
    if (target === undefined || offsets[target] === undefined) return;
    event.preventDefault();
    scroller.current?.querySelector<HTMLElement>(`[data-wagon="${offsets[target]}"]`)?.focus();
  };

  return (
    <div className="grid grid-cols-[84px_minmax(0,1fr)] max-sm:-mr-4 sm:grid-cols-[232px_minmax(0,1fr)]">
      <div className="pr-2 sm:pr-3">
        <div className="flex h-[75px] items-center gap-2.5">
          <span className="track-plate">{partition}</span>
          <span className="font-sign text-lg leading-tight font-semibold max-sm:sr-only">Partition {partition}</span>
        </div>
        <ul>
          {groups.map((g) => <LaneLabel key={g.groupId} group={g} unread={unreadCount(track, g.groupId)} />)}
        </ul>
      </div>

      <div ref={scroller} className="track-scroller">
        <div className="relative overflow-clip" style={{ minWidth: `max(100%, ${tail + WAGON_WIDTH + 2}px)` }}>
          <div className="relative h-[75px]">
            <div className="rails" aria-hidden="true" />
            <BufferStop />
            <div className="next-slot" style={{ left: tail + 6 }}>
              {track.end || track.startedEmpty ? <>next <b>{track.end}</b></> : 'next'}
            </div>
            {pieces.map((piece) => piece.kind === 'tunnel' && (
              <TunnelDrawing key={`t${piece.tunnel.from}`} x={piece.x} width={piece.width} tunnel={piece.tunnel} />
            ))}
            <ol aria-label={`Partition ${partition} of ${topic}, ${count(track.wagons.length, 'message')}`} onKeyDown={walk}>
              {pieces.map((piece) => piece.kind === 'wagon' && (
                <li key={piece.wagon.offset} className="absolute top-0.5" style={{ left: piece.x }}>
                  <Wagon
                    wagon={piece.wagon}
                    colourIndex={keyColours[piece.wagon.key]}
                    partition={partition}
                    selected={piece.wagon.offset === selectedOffset}
                    faded={fadeUnreadBy !== '' && !piece.wagon.reads[fadeUnreadBy]}
                    tabbable={piece.wagon.offset === tabStop}
                    onFocus={() => setCursor(piece.wagon.offset)}
                    onOpen={(opener) => onOpen(piece.wagon, opener)}
                  />
                </li>
              ))}
            </ol>
          </div>
          {groups.map((g) => (
            <Lane key={g.groupId} group={g} pieces={pieces} lastRead={track.lastRead[g.groupId]} tail={tail} />
          ))}
        </div>
      </div>
    </div>
  );
}

function LaneLabel({ group, unread }: { group: Group; unread: number | null }) {
  const status = unread === null ? 'no reads seen' : unread === 0 ? 'up to date' : `${unread} behind`;
  return (
    <li className="flex h-6 items-center justify-between gap-2 text-sm">
      <span className={`truncate font-medium ${group.running ? '' : 'text-steel-600'}`} title={group.groupId}>
        {group.groupId}
      </span>
      <span className={`shrink-0 tabular-nums ${unread ? 'font-semibold text-signal' : 'text-steel-600'}`}>
        <span className="max-sm:sr-only">{group.running ? status : `stopped, ${status}`}</span>
        <span className="sm:hidden" aria-hidden="true">{unread === 0 ? '' : unread ?? '?'}</span>
      </span>
    </li>
  );
}

/** How far one group has read: a solid line for reads, a marker, then striped tape to the end. */
function Lane({ group, pieces, lastRead, tail }: { group: Group; pieces: Piece[]; lastRead?: number; tail: number }) {
  const position = lastRead === undefined ? null : positionAfter(pieces, lastRead);
  return (
    <div className={`lane ${group.running ? '' : 'lane-stopped'}`} aria-hidden="true">
      {readRuns(pieces, group.groupId).map((run) => (
        <span key={run.x} className="lane-read" style={{ left: run.x, width: run.width }} />
      ))}
      {position !== null && (
        <>
          <span className="lane-unread" style={{ left: position, width: tail - position }} />
          <svg viewBox="0 0 22 22" width="22" height="22" className="lane-marker" style={{ transform: `translateX(${position - 11}px)` }}>
            <path d="M11 1l8 8v12H3V9z" />
          </svg>
        </>
      )}
    </div>
  );
}

function BufferStop() {
  return (
    <svg viewBox="0 0 24 40" width="24" height="40" aria-hidden="true" className="absolute top-[28px] left-0">
      <path d="M6 14v24M6 18l14 20" stroke="var(--color-ink)" strokeWidth="3.5" fill="none" />
      <path d="M2 8h9v14H2z" fill="var(--color-signal)" />
    </svg>
  );
}

function TunnelDrawing({ x, width, tunnel: { from, to, cleared } }: { x: number; width: number; tunnel: Tunnel }) {
  const range = to === null ? 'Earlier messages' : from === to ? `Offset ${from}` : `Offsets ${from} to ${to}`;
  const reason = to === null ? 'unknown here' : cleared ? 'cleared from view' : 'not seen here';
  return (
    <div className="tunnel" style={{ left: x + 4, width: width - 8 }}>
      <b>{range}</b>
      <span>{reason}</span>
    </div>
  );
}
