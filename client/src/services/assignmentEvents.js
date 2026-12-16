import { apiFetch } from './http.js';

// Fetch streaming supports the same access-code header as ordinary API calls.
// Credentials never appear in a URL, and no media travels on this connection.
export async function assignmentEvents(email, { signal, onConnected, onQuestions }) {
  const response = await apiFetch(`/assignments/events?email=${encodeURIComponent(email)}`, {
    signal,
  });
  if (!response.ok || !response.body) throw new Error('Question updates could not connect.');
  onConnected();
  const reader = response.body.getReader(),
    decoder = new TextDecoder();
  let buffer = '';
  try {
    while (!signal.aborted) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');
      let end;
      while ((end = buffer.indexOf('\n\n')) !== -1) {
        const event = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        if (!event.includes('event: questions')) continue;
        const data = event
          .split('\n')
          .filter((line) => line.startsWith('data: '))
          .map((line) => line.slice(6))
          .join('\n');
        if (data) onQuestions(JSON.parse(data));
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}
