import React from 'react';
import { motion } from 'framer-motion';
import { theme, layout } from '../theme';

interface ToolOrbProps {
  id: string;
  name: string;
  category: 'read' | 'write' | 'bash' | 'mcp' | 'other';
  x: number;
  y: number;
}

const COLORS: Record<ToolOrbProps['category'], string> = {
  read: theme.toolRead,
  write: theme.toolWrite,
  bash: theme.toolBash,
  mcp: theme.toolMcp,
  other: theme.toolOther,
};

const LABELS: Record<ToolOrbProps['category'], string> = {
  read: 'R',
  write: 'W',
  bash: 'B',
  mcp: 'M',
  other: '?',
};

const ToolOrb: React.FC<ToolOrbProps> = ({ name, category, x, y }) => {
  const color = COLORS[category];
  const s = layout.toolSize;

  return (
    <g transform={`translate(${x}, ${y})`}>
      <motion.g
        initial={{ opacity: 0, scale: 0 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 24 }}
      >
        <rect x={-s} y={-s} width={s * 2} height={s * 2} rx={6} fill={color} stroke={theme.ink} strokeWidth={1} opacity={0.88} />
        <text
          textAnchor="middle"
          dominantBaseline="central"
          fill={theme.surface}
          fontSize={12}
          fontWeight={700}
          fontFamily="monospace"
        >
          {LABELS[category]}
        </text>
        <text
          y={s + 13}
          textAnchor="middle"
          fill={theme.inkSoft}
          fontSize={9}
          fontFamily="system-ui, sans-serif"
        >
          {name.length > 13 ? name.slice(0, 11) + '…' : name}
        </text>
      </motion.g>
    </g>
  );
};

export default ToolOrb;
