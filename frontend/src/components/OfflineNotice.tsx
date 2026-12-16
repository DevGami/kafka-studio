import type { ReactNode } from 'react';
import type { Connection } from '../hooks/useStudio';

const PROBLEMS: Partial<Record<Connection, { title: string; advice: ReactNode }>> = {
  'no-kafka': {
    title: 'Kafka is not reachable.',
    advice: <>Start the broker with <code>docker compose up -d --wait</code>. This page checks again every 5 seconds.</>,
  },
  'no-server': {
    title: 'The Kafka Studio server is not reachable.',
    advice: <>Start it with <code>npm start</code> in the backend folder. This page reconnects by itself.</>,
  },
};

export function OfflineNotice({ connection, hasTracks }: { connection: Connection; hasTracks: boolean }) {
  const problem = PROBLEMS[connection];
  if (!problem) return null;
  return (
    <div role="alert" className="offline-notice">
      <p className="bg-board px-4 py-3 sm:px-6">
        <b className="font-sign text-xl font-bold">{problem.title}</b>{' '}
        {problem.advice}
        {hasTracks && ' The tracks below show the last known state.'}
      </p>
    </div>
  );
}
