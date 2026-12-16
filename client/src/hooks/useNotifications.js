import { useCallback, useEffect, useRef, useState } from 'react';

export function useNotifications() {
  const [notifications, setNotifications] = useState([]);
  const timers = useRef(new Set());
  const notify = useCallback((message, type = 'info') => {
    const id = crypto.randomUUID();
    setNotifications((items) => [...items.slice(-4), { id, message, type }]);
    const timer = setTimeout(() => {
      setNotifications((items) => items.filter((item) => item.id !== id));
      timers.current.delete(timer);
    }, 4500);
    timers.current.add(timer);
  }, []);
  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);
  return { notifications, notify };
}
