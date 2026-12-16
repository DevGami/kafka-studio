import { useState, type FormEvent } from 'react';
import type { Studio } from '../hooks/useStudio';

const MAX_PARTITIONS = 12; // the server's limit

export function TopicForm({ createTopic }: Pick<Studio, 'createTopic'>) {
  const [name, setName] = useState('');
  const [partitions, setPartitions] = useState(3);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    if (await createTopic(name.trim(), partitions)) {
      setName('');
      setPartitions(3);
    }
    setBusy(false);
  };

  return (
    <form onSubmit={submit} className="desk-section">
      <h2 className="desk-title">New topic</h2>
      <label className="block">
        <span className="field-label">Name</span>
        <input className="field w-full" value={name} onChange={(e) => setName(e.target.value)} placeholder="user-events" autoComplete="off" />
      </label>
      <div role="group" aria-labelledby="partitions-label">
        <span id="partitions-label" className="field-label">Partitions</span>
        <div className="flex">
          <button type="button" className="btn w-11 px-0" aria-label="Fewer partitions" disabled={partitions === 1} onClick={() => setPartitions(partitions - 1)}>&minus;</button>
          <output className="stepper-value" aria-live="polite">{partitions}</output>
          <button type="button" className="btn w-11 px-0" aria-label="More partitions" disabled={partitions === MAX_PARTITIONS} onClick={() => setPartitions(partitions + 1)}>+</button>
        </div>
      </div>
      <button type="submit" className="btn mt-auto w-full" disabled={!name.trim() || busy}>{busy ? 'Creating' : 'Create topic'}</button>
    </form>
  );
}
