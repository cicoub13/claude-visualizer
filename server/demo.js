import { randomUUID } from 'node:crypto';

// Scripted demo scenario: one full "run" lasts ~15 s then loops.
// Each step is { delay: ms, build: (ids) => event_object }.
// Delay is relative to the previous step.

function makeSteps(ids) {
  return [
    {
      delay: 0,
      ev: { type: 'system', data: { subtype: 'init', level: 'info', content: 'Session started (demo mode)' } },
    },
    {
      delay: 400,
      ev: { type: 'user_prompt', data: { text: 'Refactor the auth middleware to use JWT and add refresh-token support' } },
    },
    {
      delay: 600,
      ev: { type: 'agent_spawn', data: { id: ids.main, name: 'Claude' } },
    },
    {
      delay: 500,
      ev: { type: 'thinking', data: { content: 'I need to read the current auth middleware before proposing changes.' } },
    },
    // Read tool — file 1
    {
      delay: 700,
      ev: { type: 'tool_call', uuid: ids.read1, data: { id: ids.read1, name: 'Read', category: 'read' }, agentId: ids.main },
    },
    {
      delay: 300,
      ev: { type: 'file_operation', data: { path: 'src/middleware/auth.ts', op: 'read', toolName: 'Read', toolCallId: ids.read1 }, agentId: ids.main },
    },
    {
      delay: 200,
      ev: { type: 'tool_result', data: { tool_use_id: ids.read1, isError: false, summary: '187 lines — JWT import missing, session cookie used.' }, agentId: ids.main },
    },
    // Read tool — file 2
    {
      delay: 500,
      ev: { type: 'tool_call', uuid: ids.read2, data: { id: ids.read2, name: 'Read', category: 'read' }, agentId: ids.main },
    },
    {
      delay: 250,
      ev: { type: 'file_operation', data: { path: 'src/routes/user.ts', op: 'read', toolName: 'Read', toolCallId: ids.read2 }, agentId: ids.main },
    },
    {
      delay: 200,
      ev: { type: 'tool_result', data: { tool_use_id: ids.read2, isError: false, summary: '64 lines — calls auth.verifySession().' }, agentId: ids.main },
    },
    // Grep tool
    {
      delay: 600,
      ev: { type: 'tool_call', uuid: ids.grep, data: { id: ids.grep, name: 'Grep', category: 'read' }, agentId: ids.main },
    },
    {
      delay: 300,
      ev: { type: 'tool_result', data: { tool_use_id: ids.grep, isError: false, summary: '12 occurrences of verifySession across 7 files.' }, agentId: ids.main },
    },
    // Spawn sub-agent (Explore)
    {
      delay: 700,
      ev: { type: 'agent_spawn', data: { id: ids.sub, name: 'Explore', description: 'Find all JWT-related dependencies' }, agentId: ids.main },
    },
    // Bash inside sub-agent
    {
      delay: 600,
      ev: { type: 'tool_call', uuid: ids.bash, data: { id: ids.bash, name: 'Bash', category: 'bash' }, agentId: ids.sub },
    },
    {
      delay: 800,
      ev: { type: 'tool_result', data: { tool_use_id: ids.bash, isError: false, summary: 'jsonwebtoken@9.0.2 not in package.json — must add.' }, agentId: ids.sub },
    },
    {
      delay: 400,
      ev: { type: 'agent_complete', data: { id: ids.sub } },
    },
    // MCP tool call
    {
      delay: 700,
      ev: { type: 'tool_call', uuid: ids.mcp, data: { id: ids.mcp, name: 'mcp__serena__find_symbol', category: 'mcp' }, agentId: ids.main },
    },
    {
      delay: 500,
      ev: { type: 'tool_result', data: { tool_use_id: ids.mcp, isError: false, summary: 'Symbol verifySession found at auth.ts:42.' }, agentId: ids.main },
    },
    // Write tool
    {
      delay: 800,
      ev: { type: 'tool_call', uuid: ids.write1, data: { id: ids.write1, name: 'Edit', category: 'write' }, agentId: ids.main },
    },
    {
      delay: 300,
      ev: { type: 'file_operation', data: { path: 'src/middleware/auth.ts', op: 'write', toolName: 'Edit', toolCallId: ids.write1 }, agentId: ids.main },
    },
    {
      delay: 250,
      ev: { type: 'tool_result', data: { tool_use_id: ids.write1, isError: false, summary: 'Replaced verifySession with verifyJWT + refresh logic.' }, agentId: ids.main },
    },
    // Write a second file
    {
      delay: 500,
      ev: { type: 'tool_call', uuid: ids.write2, data: { id: ids.write2, name: 'Write', category: 'write' }, agentId: ids.main },
    },
    {
      delay: 300,
      ev: { type: 'file_operation', data: { path: 'src/middleware/refresh.ts', op: 'write', toolName: 'Write', toolCallId: ids.write2 }, agentId: ids.main },
    },
    {
      delay: 250,
      ev: { type: 'tool_result', data: { tool_use_id: ids.write2, isError: false, summary: 'Created refresh token handler (124 lines).' }, agentId: ids.main },
    },
    // Complete main agent
    {
      delay: 700,
      ev: { type: 'agent_complete', data: { id: ids.main } },
    },
  ];
}

// Returns a fresh set of UUIDs for one run (so every loop cycle has unique ids).
function freshIds() {
  return {
    main: randomUUID(),
    sub: randomUUID(),
    read1: randomUUID(),
    read2: randomUUID(),
    grep: randomUUID(),
    bash: randomUUID(),
    mcp: randomUUID(),
    write1: randomUUID(),
    write2: randomUUID(),
  };
}

/**
 * Start streaming synthetic demo events.
 * @param {(ev: object) => void} emit  The SSE emit closure from the HTTP handler.
 * @returns {() => void}               Cleanup function — call on connection close.
 */
export function startDemoStream(emit) {
  let currentTimeout = null;
  let cancelled = false;

  function runCycle() {
    const ids = freshIds();
    const steps = makeSteps(ids);
    let stepIndex = 0;

    function scheduleNext() {
      if (cancelled) return;
      if (stepIndex >= steps.length) {
        // Pause between cycles then restart.
        currentTimeout = setTimeout(runCycle, 2000);
        return;
      }
      const { delay, ev } = steps[stepIndex++];
      currentTimeout = setTimeout(() => {
        if (cancelled) return;
        emit({ timestamp: Date.now(), ...ev });
        scheduleNext();
      }, delay);
    }

    scheduleNext();
  }

  runCycle();

  return function cleanup() {
    cancelled = true;
    if (currentTimeout !== null) clearTimeout(currentTimeout);
  };
}
