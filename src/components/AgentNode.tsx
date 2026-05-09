import React from 'react';
import { motion } from 'framer-motion';
import { theme, layout } from '../theme';

interface AgentNodeProps {
  id: string;
  name: string;
  status: 'active' | 'complete';
  x: number;
  y: number;
}

const AgentNode: React.FC<AgentNodeProps> = ({ name, status, x, y }) => {
  const color = status === 'active' ? theme.agentActive : theme.agentDone;
  const r = layout.agentSize;
  const initial = name.charAt(0).toUpperCase();

  return (
    <g transform={`translate(${x}, ${y})`}>
      <motion.g
        initial={{ opacity: 0, scale: 0.3 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.3 }}
        transition={{ type: 'spring', stiffness: 280, damping: 22 }}
      >
        {status === 'active' && (
          <circle r={r + 8} fill="none" stroke={color} strokeWidth={1} opacity={0.2} />
        )}
        <circle r={r} fill={color} stroke={theme.ink} strokeWidth={1.5} opacity={0.92} />
        <text
          textAnchor="middle"
          dominantBaseline="central"
          fill={theme.surface}
          fontSize={15}
          fontWeight={700}
          fontFamily="system-ui, sans-serif"
        >
          {initial}
        </text>
        <text
          y={r + 15}
          textAnchor="middle"
          fill={theme.inkSoft}
          fontSize={10}
          fontFamily="system-ui, sans-serif"
          letterSpacing="0.04em"
        >
          {name.length > 16 ? name.slice(0, 14) + '…' : name}
        </text>
        <text
          y={r + 27}
          textAnchor="middle"
          fill={color}
          fontSize={8}
          fontFamily="monospace"
          letterSpacing="0.08em"
          opacity={0.7}
        >
          {status.toUpperCase()}
        </text>
      </motion.g>
    </g>
  );
};

export default AgentNode;
