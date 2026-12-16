import type { LogState } from '../lib/log';
import { count } from '../lib/messages';
import type { Filters } from './Yard';

type Props = { log: LogState; filters: Filters; onChange: (filters: Filters) => void; onClear: () => void };

/** Filters for the track diagram. */
export function DiagramBar({ log, filters, onChange, onClear }: Props) {
  const partitions = Math.max(0, ...(log.topics ?? []).map((t) => t.partitions.length));
  const wagons = Object.values(log.tracks).reduce((sum, track) => sum + track.wagons.length, 0);

  return (
    <div className="grid grid-cols-2 items-center gap-x-4 border-b sm:flex sm:flex-wrap sm:gap-x-5 border-steel-300 bg-steel-100 px-4 py-1 sm:px-6">
      <label className="sm:flex sm:items-center sm:gap-2">
        <span className="block text-sm sm:text-base">Group</span>
        <select
          className="field w-full sm:w-40" value={filters.group}
          onChange={(e) => onChange({ ...filters, group: e.target.value })}
        >
          <option value="">All groups</option>
          {log.groups.map((g) => <option key={g.groupId}>{g.groupId}</option>)}
        </select>
      </label>
      <label className="sm:flex sm:items-center sm:gap-2">
        <span className="block text-sm sm:text-base">Partition</span>
        <select
          className="field w-full sm:w-20" value={filters.partition ?? ''}
          onChange={(e) => onChange({ ...filters, partition: e.target.value === '' ? null : Number(e.target.value) })}
        >
          <option value="">All</option>
          {Array.from({ length: partitions }, (_, id) => <option key={id}>{id}</option>)}
        </select>
      </label>
      <label className="flex min-h-11 cursor-pointer items-center gap-2">
        <input
          type="checkbox" className="size-5 accent-ink" checked={filters.follow}
          onChange={(e) => onChange({ ...filters, follow: e.target.checked })}
        />
        <span>Follow<span className="max-sm:sr-only"> new messages</span></span>
      </label>
      <div className="flex items-center justify-end gap-1 sm:gap-2 lg:ml-auto">
        <span className="text-steel-600 tabular-nums max-sm:sr-only">{count(wagons, 'message')} on view</span>
        <button
          type="button" className="btn-text whitespace-nowrap max-sm:-mr-3" disabled={wagons === 0} onClick={onClear}
          title="Takes the messages off this diagram. They stay in Kafka."
        >
          Clear view
        </button>
      </div>
    </div>
  );
}
