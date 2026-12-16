export type Draft = { key: string; payload: string };

const json = (value: object) => JSON.stringify(value, null, 2);

export const TEMPLATES: (Draft & { label: string })[] = [
  { label: 'User signup', key: 'user-123', payload: json({ event: 'user.signup', userId: 'user-123', email: 'alice@example.com', plan: 'pro' }) },
  { label: 'Order created', key: 'order-456', payload: json({ event: 'order.created', orderId: 'order-456', amount: 99.99, currency: 'USD' }) },
  { label: 'Page view', key: '', payload: json({ event: 'page.view', path: '/dashboard', sessionId: 'sess-789' }) },
  { label: 'Error log', key: 'svc-api', payload: json({ level: 'ERROR', service: 'svc-api', message: 'DB connection timeout', code: 504 }) },
];

// Few enough that keys repeat within ten messages, and their hashes reach every track of a 3-partition topic.
const CUSTOMERS = ['ava', 'chloe', 'dan', 'jonas', 'leo', 'uma'];
const PAGES = ['/', '/search', '/cart', '/help'];
const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];

export function randomOrder(): Draft {
  const customer = pick(CUSTOMERS);
  const amount = Math.round(500 + Math.random() * 9500) / 100;
  return { key: customer, payload: json({ event: 'order.created', customer, amount, currency: 'USD' }) };
}

export function randomPageView(): Draft {
  return { key: '', payload: json({ event: 'page.view', path: pick(PAGES) }) };
}

export function prettyPayload(value: string): string {
  try {
    return JSON.stringify(JSON.parse(value), null, 2);
  } catch {
    return value;
  }
}

export const clockTime = (iso: string) => new Date(iso).toLocaleTimeString([], { hour12: false });
export const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;
