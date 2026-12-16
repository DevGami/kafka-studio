import { useState, type FormEvent } from 'react';
import type { Studio } from '../hooks/useStudio';
import { useTopicChoice } from '../hooks/useTopicChoice';
import type { Group, TopicInfo } from '../lib/log';

type Props = Pick<Studio, 'startGroup' | 'stopGroup' | 'forgetGroup'> & { groups: Group[]; topics: TopicInfo[] };

/** The lever frame: one lever per consumer group. Pulled means the group is reading. */
export function GroupLevers({ groups, topics, startGroup, stopGroup, forgetGroup }: Props) {
  const [groupId, setGroupId] = useState('');
  const [topic, setTopic] = useTopicChoice(topics);
  const [busyId, setBusyId] = useState<string | null>(null);

  const start = async (id: string, groupTopics: string[]) => {
    setBusyId(id);
    const started = await startGroup(id, groupTopics);
    setBusyId(null);
    return started;
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (groupId.trim() && topic && await start(groupId.trim(), [topic])) setGroupId('');
  };
  const toggle = async (group: Group) => {
    if (!group.running) return start(group.groupId, group.topics);
    setBusyId(group.groupId);
    await stopGroup(group.groupId);
    setBusyId(null);
  };

  return (
    <section aria-labelledby="groups-title" className="desk-section">
      <h2 id="groups-title" className="desk-title">Consumer groups</h2>
      <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
        <label className="min-w-28 flex-1">
          <span className="field-label">Group ID</span>
          <input className="field w-full" value={groupId} onChange={(e) => setGroupId(e.target.value)} placeholder="analytics" autoComplete="off" />
        </label>
        <label className="min-w-28 flex-1">
          <span className="field-label">Reads topic</span>
          <select className="field w-full" value={topic} onChange={(e) => setTopic(e.target.value)}>
            {topics.length === 0 && <option value="">No topics</option>}
            {topics.map((t) => <option key={t.name}>{t.name}</option>)}
          </select>
        </label>
        <button type="submit" className="btn" disabled={!groupId.trim() || !topic || busyId !== null}>
          {busyId !== null && busyId === groupId.trim() ? 'Starting' : 'Start'}
        </button>
      </form>

      {groups.length === 0 ? (
        <p className="my-auto max-w-[46ch] text-[15px] leading-snug">
          No groups yet. A new group only gets messages sent after it starts, so start one before you send.
        </p>
      ) : (
        <ul className="lever-frame">
          {groups.map((g) => (
            <li key={g.groupId} className="flex w-[176px] shrink-0 items-center gap-1">
              <button
                type="button" role="switch" aria-checked={g.running}
                aria-label={`${g.groupId}, reading ${g.topics.join(', ')}`}
                disabled={busyId === g.groupId}
                className="lever"
                onClick={() => toggle(g)}
              >
                <Lever pulled={g.running} />
              </button>
              <div className="min-w-0 text-sm leading-snug">
                <p className="truncate text-base font-semibold" title={g.groupId}>{g.groupId}</p>
                <p className="truncate" title={g.topics.join(', ')}>{g.topics.join(', ')}</p>
                <p className="tabular-nums">{g.running ? `${g.messageCount} read` : 'Stopped'}</p>
                {!g.running && (
                  <button type="button" className="btn-text -ml-3" onClick={() => forgetGroup(g.groupId)} aria-label={`Remove ${g.groupId} from the page`}>Remove</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Lever({ pulled }: { pulled: boolean }) {
  return (
    <svg viewBox="0 0 68 104" width="68" height="104" aria-hidden="true">
      <g className="lever-arm" style={{ transform: `rotate(${pulled ? 17 : -17}deg)` }}>
        <path d="M31.5 30h5v66h-5z" fill="var(--color-steel-600)" />
        <path d="M29.5 42h9v54h-9z" fill={pulled ? 'var(--color-ink)' : 'var(--color-board)'} stroke="var(--color-ink)" strokeWidth="1.5" />
        <path d="M30.5 8a3.5 3.5 0 0 1 7 0v34h-7z" fill="#fff" stroke="var(--color-ink)" strokeWidth="1.5" />
        <path d="M41.5 17v19l-4 5" stroke="var(--color-ink)" strokeWidth="2" fill="none" />
      </g>
      <path d="M4 102V92q0-4 4-4.5Q34 82 60 87.5q4 .5 4 4.5v10z" fill="var(--color-ink)" />
    </svg>
  );
}
