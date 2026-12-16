import { emptyTrack, trackId, type LogState, type TopicInfo } from '../lib/log';
import { count } from '../lib/messages';
import type { Selection } from '../App';
import { Track } from './Track';

export type Filters = { group: string; partition: number | null; follow: boolean };

type Props = {
  topic: TopicInfo;
  log: LogState;
  filters: Filters;
  selection: Selection | null;
  onSelect: (selection: Selection, opener: HTMLElement) => void;
  onDelete: () => void;
};

/** One topic, drawn as a station yard with a track per partition. */
export function Yard({ topic, log, filters, selection, onSelect, onDelete }: Props) {
  const groups = log.groups.filter((g) => g.topics.includes(topic.name) && (!filters.group || g.groupId === filters.group));
  const partitions = topic.partitions.filter((p) => filters.partition === null || p.id === filters.partition);
  const headingId = `yard-${topic.name}`;

  return (
    <section aria-labelledby={headingId} className="px-4 pt-2 pb-3 sm:px-6">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-4">
          <h2 id={headingId} className="nameboard">{topic.name}</h2>
          <p className="text-steel-600">
            {count(topic.partitions.length, 'partition')}
            {groups.length === 0 && !filters.group && ', no groups reading'}
          </p>
        </div>
        <button type="button" className="btn-text" onClick={onDelete} aria-label={`Delete topic ${topic.name}`}>
          Delete topic
        </button>
      </div>

      {partitions.length === 0 && (
        <p className="py-4 text-steel-600">This topic has no partition {filters.partition}.</p>
      )}
      <div className="divide-y divide-steel-200">
        {partitions.map((p) => (
          <div key={p.id} className="py-1">
            <Track
              topic={topic.name}
              partition={p.id}
              track={log.tracks[trackId(topic.name, p.id)] ?? emptyTrack(false)}
              groups={groups}
              keyColours={log.keyColours}
              follow={filters.follow}
              fadeUnreadBy={filters.group}
              selectedOffset={selection?.topic === topic.name && selection.partition === p.id ? selection.offset : null}
              onOpen={(wagon, opener) => onSelect({ topic: topic.name, partition: p.id, offset: wagon.offset }, opener)}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
