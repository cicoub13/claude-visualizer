import React, { useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { SessionEvent } from '../types';
import { theme, layout } from '../theme';
import AgentNode from './AgentNode';
import ToolOrb from './ToolOrb';
import FileNode from './FileNode';

function seededRandom(seed: string): number {
  let h = 5381;
  for (let i = 0; i < seed.length; i++) {
    h = ((h << 5) + h + seed.charCodeAt(i)) & 0x7fffffff;
  }
  return (h % 10000) / 10000;
}

function ringPos(id: string, index: number, total: number, radius: number) {
  const base = total > 1 ? (index / total) * Math.PI * 2 - Math.PI / 2 : 0;
  const angle = base + (seededRandom(id) - 0.5) * layout.jitterAngle;
  const r = radius + (seededRandom(id + '_r') - 0.5) * layout.jitterRadius * 2;
  return { x: Math.cos(angle) * r, y: Math.sin(angle) * r };
}

function bezier(sx: number, sy: number, tx: number, ty: number): string {
  const cx1 = sx * 0.5;
  const cy1 = sy * 0.5;
  const cx2 = tx * 0.5;
  const cy2 = ty * 0.5;
  return `M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${cx1.toFixed(1)} ${cy1.toFixed(1)} ${cx2.toFixed(1)} ${cy2.toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)}`;
}

interface SceneProps {
  events: SessionEvent[];
}

const Scene: React.FC<SceneProps> = ({ events }) => {
  const agentNodes = useMemo(() => {
    const filtered = events.filter(e => e.type === 'agent_spawn' || e.type === 'agent_complete');
    return filtered.map((e, i) => {
      const id = (e.data as { id?: string }).id || `agent-${i}`;
      const pos = ringPos(id, i, filtered.length, layout.agentRadius);
      return {
        id,
        name: (e.data as { name?: string }).name || `Agent ${i + 1}`,
        status: (e.type === 'agent_spawn' ? 'active' : 'complete') as 'active' | 'complete',
        agentId: e.agentId,
        ...pos,
      };
    });
  }, [events]);

  const toolNodes = useMemo(() => {
    const filtered = events.filter(e => e.type === 'tool_call');
    return filtered.map((e, i) => {
      const id = `tool-${i}`;
      const callId = (e.data as { id?: string }).id;
      const pos = ringPos(id, i, filtered.length, layout.toolRadius);
      return {
        id,
        callId,
        name: (e.data as { name?: string }).name || 'Tool',
        category: ((e.data as { category?: string }).category || 'other') as 'read' | 'write' | 'bash' | 'mcp' | 'other',
        agentId: e.agentId,
        ...pos,
      };
    });
  }, [events]);

  const fileNodes = useMemo(() => {
    const filtered = events.filter(e => e.type === 'file_operation');
    return filtered.map((e, i) => {
      const id = `file-${i}`;
      const pos = ringPos(id, i, filtered.length, layout.fileRadius);
      return {
        id,
        path: (e.data as { path?: string }).path || '/unknown',
        opType: ((e.data as { op?: string }).op || 'read') as 'read' | 'write',
        agentId: e.agentId,
        toolCallId: (e.data as { toolCallId?: string }).toolCallId,
        ...pos,
      };
    });
  }, [events]);

  const links = useMemo(() => {
    const agentPos = new Map<string, { x: number; y: number }>();
    agentNodes.forEach(a => agentPos.set(a.id, { x: a.x, y: a.y }));

    const toolPos = new Map<string, { x: number; y: number }>();
    toolNodes.forEach(t => { if (t.callId) toolPos.set(t.callId, { x: t.x, y: t.y }); });

    const out: Array<{ key: string; d: string; stroke: string; width: number; opacity: number }> = [];

    // Centre (orchestrateur) → agents spawned
    agentNodes.forEach(a => {
      out.push({ key: `ca-${a.id}`, d: bezier(0, 0, a.x, a.y), stroke: theme.primary, width: 1.5, opacity: 0.5 });
    });

    // Centre (orchestrateur) → outils appelés directement (sans agent visible)
    toolNodes.forEach(t => {
      const from = t.agentId ? agentPos.get(t.agentId) : undefined;
      if (from) {
        out.push({ key: `at-${t.id}`, d: bezier(from.x, from.y, t.x, t.y), stroke: theme.link, width: 1, opacity: 0.8 });
      } else {
        out.push({ key: `ct-${t.id}`, d: bezier(0, 0, t.x, t.y), stroke: theme.primary, width: 1, opacity: 0.35 });
      }
    });

    fileNodes.forEach(f => {
      const fromAgent = f.agentId ? agentPos.get(f.agentId) : undefined;
      if (fromAgent) out.push({
        key: `af-${f.id}`,
        d: bezier(fromAgent.x, fromAgent.y, f.x, f.y),
        stroke: f.opType === 'write' ? theme.fileWrite : theme.fileRead,
        width: 1,
        opacity: 0.45,
      });

      if (f.toolCallId) {
        const fromTool = toolPos.get(f.toolCallId);
        if (fromTool) out.push({
          key: `tf-${f.id}`,
          d: bezier(fromTool.x, fromTool.y, f.x, f.y),
          stroke: f.opType === 'write' ? theme.toolWrite : theme.toolRead,
          width: 1.5,
          opacity: 0.65,
        });
      }
    });

    return out;
  }, [agentNodes, toolNodes, fileNodes]);

  return (
    <svg
      width="100%"
      height="100%"
      viewBox="-700 -520 1400 1040"
      preserveAspectRatio="xMidYMid meet"
      style={{ position: 'absolute', inset: 0 }}
    >
      {/* Centre : logo Claude Code */}
      <image href="/claudecode.png" x={-38} y={-38} width={76} height={76} opacity={0.8} />

      {/* Cercles de guide discrets */}
      <circle cx={0} cy={0} r={layout.agentRadius} fill="none" stroke={theme.ink} strokeWidth={0.5} opacity={0.06} />
      <circle cx={0} cy={0} r={layout.toolRadius} fill="none" stroke={theme.ink} strokeWidth={0.5} opacity={0.04} />
      <circle cx={0} cy={0} r={layout.fileRadius} fill="none" stroke={theme.ink} strokeWidth={0.5} opacity={0.03} />

      {/* Liens */}
      <AnimatePresence>
        {links.map(link => (
          <motion.path
            key={link.key}
            d={link.d}
            stroke={link.stroke}
            strokeWidth={link.width}
            fill="none"
            initial={{ opacity: 0 }}
            animate={{ opacity: link.opacity }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
          />
        ))}
      </AnimatePresence>

      {/* Noeuds */}
      <AnimatePresence>
        {agentNodes.map(a => <AgentNode key={a.id} {...a} />)}
      </AnimatePresence>
      <AnimatePresence>
        {toolNodes.map(t => <ToolOrb key={t.id} {...t} />)}
      </AnimatePresence>
      <AnimatePresence>
        {fileNodes.map(f => <FileNode key={f.id} {...f} />)}
      </AnimatePresence>
    </svg>
  );
};

export default Scene;
