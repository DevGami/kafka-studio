import { useRef, useState } from 'react';
import { ConfirmDialog, type Confirmation } from './components/ConfirmDialog';
import { DiagramBar } from './components/DiagramBar';
import { DiagramKey } from './components/DiagramKey';
import { DispatchDesk } from './components/DispatchDesk';
import { EmptyYard } from './components/EmptyYard';
import { GroupLevers } from './components/GroupLevers';
import { Header } from './components/Header';
import { OfflineNotice } from './components/OfflineNotice';
import { Toasts } from './components/Toasts';
import { TopicForm } from './components/TopicForm';
import { Waybill } from './components/Waybill';
import { Yard, type Filters } from './components/Yard';
import { useStudio } from './hooks/useStudio';
import { useToasts } from './hooks/useToasts';
import { trackId } from './lib/log';

/** The message whose details are open. */
export type Selection = { topic: string; partition: number; offset: number };

export default function App() {
  const { toasts, notify, dismiss } = useToasts();
  const studio = useStudio(notify);
  const { log, connection } = studio;
  const topics = log.topics ?? [];

  const [filters, setFilters] = useState<Filters>({ group: '', partition: null, follow: true });
  const [selection, setSelection] = useState<Selection | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [settingUp, setSettingUp] = useState(false);
  const opener = useRef<HTMLElement | null>(null);

  // A filter or selection can outlive its group, topic or message.
  const activeFilters = log.groups.some((g) => g.groupId === filters.group) ? filters : { ...filters, group: '' };
  const selected = selection && log.tracks[trackId(selection.topic, selection.partition)]
    ?.wagons.some((w) => w.offset === selection.offset) ? selection : null;

  const closeWaybill = () => {
    setSelection(null);
    opener.current?.focus();
  };

  const setUpExample = async () => {
    setSettingUp(true);
    if (await studio.createTopic('orders', 3)) {
      await studio.startGroup('analytics', ['orders']);
      await studio.startGroup('billing', ['orders']);
    }
    setSettingUp(false);
  };

  return (
    <div className="shell">
      <Header
        connection={connection}
        topics={topics.length}
        groups={log.groups.filter((g) => g.running).length}
        totalSent={studio.totalSent}
        onReset={() => setConfirmation({
          title: 'Delete every topic on this broker?',
          detail: 'This stops all consumer groups and deletes all topics with their messages. It cannot be undone.',
          action: 'Reset all',
          onConfirm: studio.reset,
        })}
      />
      <DiagramBar log={log} filters={activeFilters} onChange={setFilters} onClear={studio.clear} />

      <main className={`diagram ${selected ? 'diagram-with-waybill' : ''}`}>
        <div className="diagram-board">
          <OfflineNotice connection={connection} hasTracks={topics.length > 0} />
          {log.topics === null && connection !== 'no-kafka' && connection !== 'no-server' && (
            <p className="px-4 py-8 sm:px-6">Reading the topics from Kafka.</p>
          )}
          {log.topics?.length === 0 && <EmptyYard onSetUpExample={setUpExample} busy={settingUp} />}
          <div className="divide-y divide-steel-300">
            {topics.map((topic) => (
              <Yard
                key={topic.name}
                topic={topic}
                log={log}
                filters={activeFilters}
                selection={selected}
                onSelect={(next, element) => { opener.current = element; setSelection(next); }}
                onDelete={() => setConfirmation({
                  title: `Delete ${topic.name}?`,
                  detail: 'Kafka deletes the topic and all its messages. It cannot be undone.',
                  action: 'Delete topic',
                  onConfirm: () => studio.deleteTopic(topic.name),
                })}
              />
            ))}
          </div>
          {topics.length > 0 && <DiagramKey />}
        </div>
        {selected && <Waybill log={log} selection={selected} onSelect={setSelection} onClose={closeWaybill} />}
      </main>

      <div className="desk">
        <TopicForm createTopic={studio.createTopic} />
        <GroupLevers
          groups={log.groups} topics={topics}
          startGroup={studio.startGroup} stopGroup={studio.stopGroup} forgetGroup={studio.forgetGroup}
        />
        <DispatchDesk topics={topics} send={studio.send} sendBatch={studio.sendBatch} />
      </div>

      <Toasts toasts={toasts} onDismiss={dismiss} />
      {confirmation && <ConfirmDialog {...confirmation} onClose={() => setConfirmation(null)} />}
    </div>
  );
}
