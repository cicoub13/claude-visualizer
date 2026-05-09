import React, { useEffect, useRef, useState } from 'react';
import Scene from './components/Scene';
import ControlPanel from './components/ControlPanel';
import { SessionEvent } from './types';
import { theme } from './theme';

const ELEMENT_TTL_MS = 8000;

const App: React.FC = () => {
  const [events, setEvents] = useState<SessionEvent[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const isPausedRef = useRef(false);

  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);

  useEffect(() => {
    const es = new EventSource('http://localhost:3001/api/events');
    es.onopen = () => setIsConnected(true);
    es.onmessage = (e) => {
      if (isPausedRef.current) return;
      try {
        const eventData: SessionEvent = JSON.parse(e.data);
        eventData.receivedAt = Date.now();
        setEvents((prev) => [...prev, eventData]);
      } catch {}
    };
    es.onerror = () => setIsConnected(false);
    return () => es.close();
  }, []);

  useEffect(() => {
    if (isPaused) return;
    const interval = setInterval(() => {
      const cutoff = Date.now() - ELEMENT_TTL_MS;
      setEvents((prev) => {
        const next = prev.filter(e => (e.receivedAt ?? 0) >= cutoff);
        return next.length === prev.length ? prev : next;
      });
    }, 500);
    return () => clearInterval(interval);
  }, [isPaused]);

  return (
    <div style={{ width: '100vw', height: '100vh', position: 'relative', background: theme.bg }}>
      <Scene events={events} />
      <ControlPanel
        isPaused={isPaused}
        onTogglePause={() => setIsPaused(p => !p)}
        eventsCount={events.length}
      />
      <div style={{
        position: 'absolute',
        top: 20,
        left: 20,
        color: isConnected ? theme.primary : theme.inkSoft,
        fontSize: 13,
        fontFamily: 'monospace',
        letterSpacing: '0.06em',
        fontWeight: 600,
      }}>
        {isConnected ? '● LIVE' : '○ DISCONNECTED'}
      </div>
    </div>
  );
};

export default App;
