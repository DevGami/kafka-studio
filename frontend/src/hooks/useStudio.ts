import { useCallback, useEffect, useReducer, useState } from 'react';
import { io } from 'socket.io-client';
import { call } from '../lib/api';
import { initialLog, logReducer, type Delivery, type GroupInfo, type TopicInfo } from '../lib/log';
import { count, type Draft } from '../lib/messages';
import type { Notify } from './useToasts';

export type Connection = 'checking' | 'connected' | 'no-kafka' | 'no-server';
export type Receipt = { topic: string; partition: number; offset: string };

const STATS_INTERVAL_MS = 5000;
// The broker answers in a few milliseconds; the pause lets you watch each wagon arrive.
const BATCH_PAUSE_MS = 140;
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Connects to the backend, keeps the log up to date and offers every action the API has. */
export function useStudio(notify: Notify) {
  const [log, dispatch] = useReducer(logReducer, initialLog);
  const [socketUp, setSocketUp] = useState<boolean | null>(null);
  const [kafka, setKafka] = useState<'checking' | 'up' | 'down' | 'unknown'>('checking');
  const [totalSent, setTotalSent] = useState(0);

  useEffect(() => {
    const socket = io();
    socket.on('connect', () => setSocketUp(true));
    socket.on('connect_error', () => setSocketUp(false));
    socket.on('disconnect', () => {
      setSocketUp(false);
      dispatch({ type: 'connection-lost' });
    });
    socket.on('topic-update', (topics: TopicInfo[]) => dispatch({ type: 'topics', topics }));
    socket.on('consumer-update', (groups: GroupInfo[]) => dispatch({ type: 'groups', groups }));
    socket.on('kafka-message', (delivery: Delivery) => dispatch({ type: 'delivered', delivery, now: Date.now() }));
    socket.on('consumer-crash', ({ groupId }: { groupId: string }) =>
      notify('error', `Consumer group "${groupId}" stopped after an error`));
    return () => { socket.disconnect(); };
  }, [notify]);

  const checkStats = useCallback(async () => {
    try {
      const response = await fetch('/api/stats');
      const stats = await response.json();
      setKafka(stats.success ? 'up' : 'down');
      if (stats.success) setTotalSent(stats.totalMessagesSent);
    } catch {
      setKafka('unknown');
    }
  }, []);

  useEffect(() => {
    const first = setTimeout(checkStats);
    const timer = setInterval(checkStats, STATS_INTERVAL_MS);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [checkStats]);

  // The server only pushes topics when they change or a page connects, so ask again once Kafka is back.
  useEffect(() => {
    if (kafka === 'down') dispatch({ type: 'connection-lost' });
    if (kafka !== 'up') return;
    call<{ topics: TopicInfo[] }>('GET', '/topics')
      .then(({ topics }) => dispatch({ type: 'topics', topics }))
      .catch(() => {}); // the next stats check reports the problem
  }, [kafka]);

  /** Runs a call, shows its outcome and resolves to whether it worked. */
  const run = useCallback(async (type: 'success' | 'info', request: () => Promise<{ message?: string }>) => {
    try {
      notify(type, (await request()).message ?? 'Done');
      return true;
    } catch (error) {
      notify('error', (error as Error).message);
      return false;
    }
  }, [notify]);

  const createTopic = (topic: string, partitions: number) =>
    run('success', () => call('POST', '/topics', { topic, partitions }));
  const deleteTopic = (topic: string) =>
    run('success', () => call('DELETE', `/topics/${encodeURIComponent(topic)}`));
  const startGroup = (groupId: string, topics: string[]) =>
    run('success', () => call('POST', '/consumers/start', { groupId, topics }));
  const stopGroup = (groupId: string) =>
    run('info', () => call('POST', '/consumers/stop', { groupId }));
  const reset = () => run('info', async () => {
    await call('POST', '/reset');
    return { message: 'System reset: all topics and consumers cleared' };
  });

  const produce = async (topic: string, { key, payload }: Draft): Promise<Receipt> => {
    const reply = await call<Receipt>('POST', '/produce', { topic, key, message: payload });
    const receipt = { topic, partition: reply.partition, offset: reply.offset };
    const now = Date.now();
    dispatch({
      type: 'sent', now,
      sent: { ...receipt, key: key.trim(), value: payload, sentAt: new Date(now).toISOString() },
    });
    return receipt;
  };

  const send = async (topic: string, draft: Draft) => {
    let receipt: Receipt | null = null;
    await run('success', async () => {
      receipt = await produce(topic, draft);
      return { message: `Sent to ${topic}, partition ${receipt.partition}, offset ${receipt.offset}` };
    });
    checkStats();
    return receipt as Receipt | null;
  };

  /** Sends one after the other, and stops at the first failure. */
  const sendBatch = async (topic: string, drafts: Draft[], onProgress: (sent: number) => void) => {
    const receipts: Receipt[] = [];
    try {
      for (const draft of drafts) {
        receipts.push(await produce(topic, draft));
        onProgress(receipts.length);
        await pause(BATCH_PAUSE_MS);
      }
      notify('success', `Sent ${count(receipts.length, 'message')} to ${topic}`);
    } catch (error) {
      notify('error', `Stopped after ${receipts.length} of ${drafts.length}. ${(error as Error).message}`);
    }
    checkStats();
    return receipts;
  };

  let connection: Connection = 'checking';
  if (socketUp === false || kafka === 'unknown') connection = 'no-server';
  else if (kafka === 'down') connection = 'no-kafka';
  else if (socketUp && kafka === 'up') connection = 'connected';

  return {
    log, connection, totalSent,
    createTopic, deleteTopic, startGroup, stopGroup, reset, send, sendBatch,
    clear: () => dispatch({ type: 'clear' }),
    forgetGroup: (groupId: string) => dispatch({ type: 'forget-group', groupId }),
  };
}

export type Studio = ReturnType<typeof useStudio>;
