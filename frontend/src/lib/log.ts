/**
 * What this page knows about the log, and nothing more.
 *
 * Offsets reach the page in two ways: the reply to a message it sent, and reads by
 * consumer groups over Socket.IO. Anything else on the broker stays unknown here, so a
 * track records its gaps instead of pretending the log starts where the page did.
 */

export type TopicInfo = { name: string; partitions: { id: number; leader: number; replicas: number }[] };
export type GroupInfo = { groupId: string; topics: string[]; subscribedAt: string; messageCount: number };
/** Stopped groups stay listed, so they can be started again and resume. */
export type Group = GroupInfo & { running: boolean };

export type Delivery = {
  groupId: string; topic: string; partition: number;
  key: string; value: string; offset: string; timestamp: string;
};
export type Sent = { topic: string; partition: number; offset: string; key: string; value: string; sentAt: string };

export type Wagon = {
  offset: number;
  /** Empty when the message has no key. */
  key: string;
  value: string;
  /** Set only when this page sent the message. */
  sentAt?: string;
  /** When the page first saw it, in milliseconds. */
  seenAt: number;
  /** Group ID -> time of the read. */
  reads: Record<string, string>;
};

export type Track = {
  wagons: Wagon[];
  /** The offset after the highest one seen. Other programs may have written more. */
  end: number;
  /** Offsets below this were taken off the diagram by Clear or by the size limit. */
  clearedBelow: number;
  /** The topic was created while the page was watching, so it started empty. */
  startedEmpty: boolean;
  /** Group ID -> last offset it was seen reading. */
  lastRead: Record<string, number>;
};

export type LogState = {
  /** null until the server has sent the first list. */
  topics: TopicInfo[] | null;
  groups: Group[];
  tracks: Record<string, Track>;
  /** Key -> index into the wagon colours, in order of first appearance. */
  keyColours: Record<string, number>;
  /** False after a lost connection: topics may have changed unseen. */
  watching: boolean;
};

export type LogAction =
  | { type: 'topics'; topics: TopicInfo[] }
  | { type: 'groups'; groups: GroupInfo[] }
  | { type: 'delivered'; delivery: Delivery; now: number }
  | { type: 'sent'; sent: Sent; now: number }
  | { type: 'connection-lost' }
  | { type: 'clear' }
  | { type: 'forget-group'; groupId: string };

const MAX_WAGONS_PER_TRACK = 120;

export const initialLog: LogState = { topics: null, groups: [], tracks: {}, keyColours: {}, watching: false };

// Topic names cannot contain a slash.
export const trackId = (topic: string, partition: number) => `${topic}/${partition}`;

export const emptyTrack = (startedEmpty: boolean): Track => ({
  wagons: [], end: 0, clearedBelow: 0, startedEmpty, lastRead: {},
});

/** Messages between a group's last read and the known end, or null before its first read. */
export function unreadCount(track: Track, groupId: string): number | null {
  const last = track.lastRead[groupId];
  return last === undefined ? null : track.end - 1 - last;
}

export function logReducer(state: LogState, action: LogAction): LogState {
  switch (action.type) {
    case 'topics':
      return withTopics(state, action.topics);
    case 'groups':
      return withGroups(state, action.groups);
    case 'connection-lost':
      return { ...state, watching: false };
    case 'forget-group':
      return { ...state, groups: state.groups.filter((g) => g.groupId !== action.groupId) };
    case 'clear':
      return {
        ...state,
        tracks: Object.fromEntries(
          Object.entries(state.tracks).map(([id, track]) => [id, { ...track, wagons: [], clearedBelow: track.end }]),
        ),
      };
    case 'sent': {
      const { topic, partition, offset, key, value, sentAt } = action.sent;
      return withWagon(state, topic, partition, {
        offset: Number(offset), key, value, sentAt, seenAt: action.now, reads: {},
      });
    }
    case 'delivered': {
      const { groupId, topic, partition, offset, key, value, timestamp } = action.delivery;
      const next = withWagon(state, topic, partition, {
        offset: Number(offset), key, value, seenAt: action.now, reads: { [groupId]: timestamp },
      });
      const id = trackId(topic, partition);
      const track = next.tracks[id];
      return {
        ...next,
        tracks: { ...next.tracks, [id]: { ...track, lastRead: { ...track.lastRead, [groupId]: Number(offset) } } },
        groups: next.groups.map((g) => (g.groupId === groupId ? { ...g, messageCount: g.messageCount + 1 } : g)),
      };
    }
  }
}

function withTopics(state: LogState, topics: TopicInfo[]): LogState {
  const known = new Set(state.topics?.map((t) => t.name));
  const tracks: LogState['tracks'] = {};
  for (const topic of topics) {
    const startedEmpty = state.watching && state.topics !== null && !known.has(topic.name);
    for (const { id } of topic.partitions) {
      const key = trackId(topic.name, id);
      tracks[key] = (known.has(topic.name) && state.tracks[key]) || emptyTrack(startedEmpty);
    }
  }
  const names = new Set(topics.map((t) => t.name));
  const groups = state.groups.filter((g) => g.running || g.topics.some((t) => names.has(t)));
  return { ...state, topics, tracks, groups, watching: true };
}

function withGroups(state: LogState, running: GroupInfo[]): LogState {
  const byId = new Map(running.map((g) => [g.groupId, g]));
  const known = state.groups.map((group): Group => {
    const update = byId.get(group.groupId);
    byId.delete(group.groupId);
    return update ? { ...update, running: true } : { ...group, running: false };
  });
  return { ...state, groups: [...known, ...[...byId.values()].map((g) => ({ ...g, running: true }))] };
}

/** Adds a wagon, or merges it into the one already at that offset. */
function withWagon(state: LogState, topic: string, partition: number, wagon: Wagon): LogState {
  const id = trackId(topic, partition);
  let track = state.tracks[id] ?? emptyTrack(false);
  let existing = track.wagons.find((w) => w.offset === wagon.offset);
  if (existing && (existing.value !== wagon.value || existing.key !== wagon.key)) {
    // Kafka never rewrites an offset, so the topic was deleted and created again out of sight.
    track = emptyTrack(false);
    existing = undefined;
  }

  let wagons: Wagon[];
  let { clearedBelow } = track;
  if (existing) {
    const merged = { ...existing, sentAt: existing.sentAt ?? wagon.sentAt, reads: { ...existing.reads, ...wagon.reads } };
    wagons = track.wagons.map((w) => (w === existing ? merged : w));
  } else {
    wagons = [...track.wagons, wagon].sort((a, b) => a.offset - b.offset);
    if (wagons.length > MAX_WAGONS_PER_TRACK) {
      const [dropped, ...rest] = wagons;
      wagons = rest;
      clearedBelow = Math.max(clearedBelow, dropped.offset + 1);
    }
  }

  const { keyColours } = state;
  return {
    ...state,
    keyColours: !wagon.key || wagon.key in keyColours
      ? keyColours
      : { ...keyColours, [wagon.key]: Object.keys(keyColours).length },
    tracks: { ...state.tracks, [id]: { ...track, wagons, clearedBelow, end: Math.max(track.end, wagon.offset + 1) } },
  };
}
