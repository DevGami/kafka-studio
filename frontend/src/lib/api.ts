// Same origin: Vite proxies /api in development.
type Reply = { success: boolean; message?: string; error?: string };

/** Calls the API and throws an Error whose message can be shown to the user. */
export async function call<T = object>(method: string, path: string, body?: object): Promise<Reply & T> {
  let reply: Reply & T;
  try {
    const response = await fetch(`/api${path}`, {
      method,
      headers: body && { 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
    });
    reply = await response.json();
  } catch {
    throw new Error('Cannot connect to backend');
  }
  if (!reply.success) throw new Error(reply.error || reply.message || 'The request failed');
  return reply;
}
