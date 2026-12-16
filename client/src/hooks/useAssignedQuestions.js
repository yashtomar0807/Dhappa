import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../services/api.js';
import { assignmentEvents } from '../services/assignmentEvents.js';

// A text-only event stream announces new assignments; question content is fetched
// on connection/change or a manual refresh. No polling or proctoring uploads.
export function useAssignedQuestions(email) {
  const [delivery, setDelivery] = useState(null);
  const [error, setError] = useState('');
  const [connected, setConnected] = useState(false);
  const current = useRef(null),
    request = useRef(null);
  const refresh = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    try {
      const data = await api.candidateQuestions(email, controller.signal);
      if (!controller.signal.aborted) {
        current.current = data;
        setDelivery(data);
        setError('');
      }
    } catch (error) {
      if (!controller.signal.aborted) setError(error.message);
    }
  }, [email]);
  useEffect(() => {
    refresh();
    const controller = new AbortController();
    let timer;
    const connect = async () => {
      try {
        await assignmentEvents(email, {
          signal: controller.signal,
          onConnected: () => setConnected(true),
          onQuestions: ({ id }) => {
            if (!current.current || (current.current.assignment?.id || null) !== id) refresh();
          },
        });
      } catch {
        /* Reconnect after a cold start or network interruption. */
      }
      if (!controller.signal.aborted) {
        setConnected(false);
        timer = setTimeout(connect, 5000);
      }
    };
    connect();
    return () => {
      request.current?.abort();
      clearTimeout(timer);
      controller.abort();
    };
  }, [email, refresh]);
  return {
    questions: delivery?.questions || [],
    assignment: delivery?.assignment || null,
    loaded: !!delivery,
    connected,
    error,
    refresh,
  };
}
