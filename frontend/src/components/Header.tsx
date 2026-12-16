import type { Connection } from '../hooks/useStudio';
import { count } from '../lib/messages';
import { Semaphore } from './Semaphore';

const CONNECTION_TEXT: Record<Connection, string> = {
  'checking': 'Connecting',
  'connected': 'Connected',
  'no-kafka': 'Disconnected',
  'no-server': 'Disconnected',
};

type Props = { connection: Connection; topics: number; groups: number; totalSent: number; onReset: () => void };

export function Header({ connection, topics, groups, totalSent, onReset }: Props) {
  return (
    <header className="flex items-center justify-between gap-4 bg-ink px-4 text-board sm:px-6">
      <div className="flex items-center gap-3 pt-2">
        <Semaphore clear={connection === 'connected'} />
        <div className="flex flex-wrap items-baseline gap-x-4 pb-2">
          <h1 className="font-sign text-2xl leading-none font-bold">Kafka Studio</h1>
          <p role="status" className="leading-tight">{CONNECTION_TEXT[connection]}</p>
        </div>
      </div>
      <div className="flex items-center gap-6">
        <p className="hidden whitespace-nowrap tabular-nums lg:block">
          {count(topics, 'topic')}, {count(groups, 'group')} running, {totalSent} sent since the server started
        </p>
        <button type="button" className="btn-header" onClick={onReset}>Reset all</button>
      </div>
    </header>
  );
}
