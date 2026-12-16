import { useEffect, useRef, type ReactNode } from 'react';
import { trackId, type LogState } from '../lib/log';
import { clockTime, prettyPayload } from '../lib/messages';
import type { Selection } from '../App';
import { KeySwatch } from './Wagon';

type Props = { log: LogState; selection: Selection; onSelect: (selection: Selection) => void; onClose: () => void };

/** The paperwork of one wagon: everything the page knows about a message. */
export function Waybill({ log, selection, onSelect, onClose }: Props) {
  const { topic, partition, offset } = selection;
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), [topic, partition, offset]);

  const track = log.tracks[trackId(topic, partition)];
  const wagon = track?.wagons.find((w) => w.offset === offset);
  if (!wagon) return null;

  const sameKey = wagon.key ? track.wagons.filter((w) => w.key === wagon.key) : [];
  const groups = log.groups.filter((g) => g.topics.includes(topic) || wagon.reads[g.groupId]);
  const readStatus = (groupId: string) => {
    if (wagon.reads[groupId]) return `read at ${clockTime(wagon.reads[groupId])}`;
    const last = track.lastRead[groupId];
    return last !== undefined && last < offset ? 'not read yet' : 'no read seen';
  };

  return (
    <aside
      aria-label="Message details"
      className="waybill"
      onKeyDown={(event) => { if (event.key === 'Escape') onClose(); }}
    >
      <div className="flex items-start justify-between gap-3 border-b-4 border-ink pb-2">
        <h2 ref={heading} tabIndex={-1} className="font-sign text-3xl leading-none font-bold outline-none">Offset {offset}</h2>
        <button type="button" className="btn-text -mt-2 -mr-2" onClick={onClose}>Close</button>
      </div>

      <dl>
        <Entry label="Topic">{topic}</Entry>
        <Entry label="Partition">{partition}</Entry>
        <Entry label="Key">
          {wagon.key
            ? <span className="flex items-center gap-2"><KeySwatch colourIndex={log.keyColours[wagon.key]} /><span className="break-all">{wagon.key}</span></span>
            : 'None'}
        </Entry>
        <Entry label="Sent">{wagon.sentAt ? `${clockTime(wagon.sentAt)}, from this page` : 'Not from this page'}</Entry>
      </dl>

      <section>
        <h3 className="field-label">Read by</h3>
        {groups.length === 0 && <p>No group has joined this topic.</p>}
        <ul>
          {groups.map((g) => (
            <li key={g.groupId} className="flex justify-between gap-3 py-0.5">
              <span className="truncate font-medium">{g.groupId}</span>
              <span className={`shrink-0 ${wagon.reads[g.groupId] ? '' : 'text-steel-600'}`}>{readStatus(g.groupId)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3 className="field-label">Payload</h3>
        <pre className="payload">{prettyPayload(wagon.value)}</pre>
      </section>

      <section>
        <h3 className="field-label">Why partition {partition}?</h3>
        {wagon.key ? (
          <>
            <p>The producer hashes the key, so every message with the key {wagon.key} joins this track and stays in order.</p>
            {sameKey.length > 1 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {sameKey.map((w) => (
                  <button
                    key={w.offset} type="button" className="btn-offset" aria-pressed={w.offset === offset}
                    aria-label={`Offset ${w.offset}, same key`}
                    onClick={() => onSelect({ topic, partition, offset: w.offset })}
                  >
                    {w.offset}
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          <p>It has no key, so it could join any track. Messages without a key take turns, which spreads the load.</p>
        )}
      </section>
    </aside>
  );
}

function Entry({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[84px_minmax(0,1fr)] border-b border-steel-200 py-1.5">
      <dt className="text-steel-600">{label}</dt>
      <dd className="font-medium break-words">{children}</dd>
    </div>
  );
}
