import React from 'react';
import { motion } from 'framer-motion';
import { theme, layout } from '../theme';

interface FileNodeProps {
  id: string;
  path: string;
  opType: 'read' | 'write';
  x: number;
  y: number;
}

const FileNode: React.FC<FileNodeProps> = ({ path, opType, x, y }) => {
  const borderColor = opType === 'write' ? theme.fileWrite : theme.fileRead;
  const w = layout.fileWidth;
  const h = layout.fileHeight;
  const fileName = path.split('/').pop() || path;
  const label = fileName.length > 15 ? '…' + fileName.slice(-13) : fileName;

  return (
    <g transform={`translate(${x}, ${y})`}>
      <motion.g
        initial={{ opacity: 0, scale: 0.6 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.6 }}
        transition={{ type: 'spring', stiffness: 260, damping: 20 }}
      >
        <rect
          x={-w / 2}
          y={-h / 2}
          width={w}
          height={h}
          rx={5}
          fill={theme.surface}
          stroke={borderColor}
          strokeWidth={1.5}
          opacity={0.95}
        />
        <text
          textAnchor="middle"
          dominantBaseline="central"
          fill={theme.ink}
          fontSize={9}
          fontFamily="monospace"
          letterSpacing="0.02em"
        >
          {label}
        </text>
        <text
          y={h / 2 + 11}
          textAnchor="middle"
          fill={borderColor}
          fontSize={7.5}
          fontFamily="monospace"
          letterSpacing="0.06em"
          opacity={0.75}
        >
          {opType.toUpperCase()}
        </text>
      </motion.g>
    </g>
  );
};

export default FileNode;
