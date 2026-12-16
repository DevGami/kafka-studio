import { useState, type FormEvent } from 'react';
import type { Receipt, Studio } from '../hooks/useStudio';
import { useTopicChoice } from '../hooks/useTopicChoice';
import type { TopicInfo } from '../lib/log';
import { randomOrder, randomPageView, TEMPLATES, type Draft } from '../lib/messages';

const BATCH_SIZE = 10;

type Props = Pick<Studio, 'send' | 'sendBatch'> & { topics: TopicInfo[] };

export function DispatchDesk({ topics, send, sendBatch }: Props) {
  const [topic, setTopic] = useTopicChoice(topics);
  const [key, setKey] = useState(TEMPLATES[0].key);
  const [payload, setPayload] = useState(TEMPLATES[0].payload);
  const [progress, setProgress] = useState<string | null>(null);
  const [result, setResult] = useState('');
  const busy = progress !== null;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!topic || !payload.trim() || busy) return;
    setProgress('Sending');
    const receipt = await send(topic, { key, payload });
    setResult(receipt ? `Last sent: ${receipt.topic}, partition ${receipt.partition}, offset ${receipt.offset}.` : '');
    setProgress(null);
  };

  const submitBatch = async (makeDraft: () => Draft) => {
    setProgress(`Sending 1 of ${BATCH_SIZE}`);
    const drafts = Array.from({ length: BATCH_SIZE }, makeDraft);
    const receipts = await sendBatch(topic, drafts, (sent) =>
      setProgress(`Sending ${Math.min(sent + 1, BATCH_SIZE)} of ${BATCH_SIZE}`));
    setResult(receipts.length ? describeBatch(receipts) : '');
    setProgress(null);
  };

  return (
    <form onSubmit={submit} className="desk-section">
      <div className="flex flex-wrap items-baseline gap-x-4">
        <h2 className="desk-title">Send a message</h2>
        <p role="status" className="text-sm leading-5 tabular-nums">{result}</p>
      </div>
      <div className="grid min-h-0 flex-1 gap-x-4 gap-y-2 sm:grid-cols-[minmax(0,4fr)_minmax(0,7fr)]">
        <div className="flex flex-col gap-2">
          <label className="block">
            <span className="field-label">Topic</span>
            <select className="field w-full" value={topic} onChange={(e) => setTopic(e.target.value)}>
              {topics.length === 0 && <option value="">No topics</option>}
              {topics.map((t) => <option key={t.name}>{t.name}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="field-label">Key, optional</span>
            <input className="field w-full" value={key} onChange={(e) => setKey(e.target.value)} placeholder="No key: any track" autoComplete="off" />
          </label>
        </div>
        <div className="flex min-h-56 flex-col desk:min-h-0">
          <div role="group" aria-label="Templates" className="flex flex-wrap gap-x-1">
            {TEMPLATES.map((t) => (
              <button
                key={t.label} type="button" className="template" aria-pressed={payload === t.payload && key === t.key}
                onClick={() => { setPayload(t.payload); setKey(t.key); }}
              >
                {t.label}
              </button>
            ))}
          </div>
          <textarea
            aria-label="Payload, JSON or plain text" spellCheck={false}
            className="field payload-input" value={payload} onChange={(e) => setPayload(e.target.value)}
          />
        </div>
      </div>

      <div className="dispatch-actions">
        <button type="submit" className="btn-dispatch flex-1" disabled={!topic || !payload.trim() || busy}>
          {progress ?? 'Send message'}
        </button>
        <button type="button" className="btn" disabled={!topic || busy} onClick={() => submitBatch(randomOrder)}>
          Send {BATCH_SIZE}, random keys
        </button>
        <button type="button" className="btn" disabled={!topic || busy} onClick={() => submitBatch(randomPageView)}>
          Send {BATCH_SIZE}, no key
        </button>
      </div>
    </form>
  );
}

function describeBatch(receipts: Receipt[]): string {
  const perPartition = new Map<number, number>();
  for (const { partition } of receipts) perPartition.set(partition, (perPartition.get(partition) ?? 0) + 1);
  const parts = [...perPartition].sort(([a], [b]) => a - b).map(([id, n]) => `${n} to partition ${id}`);
  return `${receipts.length} sent: ${parts.join(', ')}.`;
}
