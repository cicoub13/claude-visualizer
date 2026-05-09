import React from 'react';
import { theme } from '../theme';

interface ControlPanelProps {
  isPaused: boolean;
  onTogglePause: () => void;
  eventsCount: number;
}

const ControlPanel: React.FC<ControlPanelProps> = ({ isPaused, onTogglePause, eventsCount }) => {
  const styles: Record<string, React.CSSProperties> = {
    container: {
      position: 'absolute',
      bottom: 20,
      left: '50%',
      transform: 'translateX(-50%)',
      background: 'rgba(250, 249, 245, 0.88)',
      backdropFilter: 'blur(12px)',
      borderRadius: 12,
      padding: '14px 28px',
      display: 'flex',
      alignItems: 'center',
      gap: 24,
      border: `1px solid rgba(217, 119, 87, 0.25)`,
      boxShadow: '0 2px 20px rgba(31, 31, 30, 0.08)',
    },
    label: {
      color: theme.inkSoft,
      fontSize: 10,
      fontFamily: 'monospace',
      letterSpacing: '0.08em',
      marginBottom: 4,
    },
    value: {
      color: theme.primary,
      fontSize: 17,
      fontWeight: 700,
      fontFamily: 'monospace',
    },
    button: {
      background: `rgba(217, 119, 87, 0.1)`,
      border: `1px solid rgba(217, 119, 87, 0.35)`,
      borderRadius: 8,
      padding: '7px 18px',
      color: theme.primaryDark,
      cursor: 'pointer',
      fontSize: 13,
      fontWeight: 600,
      fontFamily: 'system-ui, sans-serif',
      letterSpacing: '0.03em',
      transition: 'all 0.15s ease',
    },
    divider: {
      width: 1,
      height: 36,
      background: `rgba(217, 119, 87, 0.15)`,
    },
    stat: {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
    },
  };

  return (
    <div style={styles.container}>
      <button
        style={styles.button}
        onClick={onTogglePause}
        onMouseOver={(e) => { e.currentTarget.style.background = `rgba(217, 119, 87, 0.2)`; }}
        onMouseOut={(e) => { e.currentTarget.style.background = `rgba(217, 119, 87, 0.1)`; }}
      >
        {isPaused ? '▶ PLAY' : '⏸ PAUSE'}
      </button>

      <div style={styles.divider} />

      <div style={styles.stat}>
        <span style={styles.label}>EVENTS</span>
        <span style={styles.value}>{eventsCount}</span>
      </div>
    </div>
  );
};

export default ControlPanel;
