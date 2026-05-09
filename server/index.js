import http from 'http';
import fs from 'fs';
import path from 'path';
import { startDemoStream } from './demo.js';

const PORT = 3001;

const PROJECTS_DIR = path.join(process.env.HOME || '', '.claude', 'projects');

function listProjects() {
  if (!fs.existsSync(PROJECTS_DIR)) return [];
  return fs.readdirSync(PROJECTS_DIR, { withFileTypes: true })
    .filter(e => e.isDirectory())
    .map(e => ({
      name: e.name,
      label: e.name.replace(/-/g, '/').replace(/^\//, ''),
      mtime: fs.statSync(path.join(PROJECTS_DIR, e.name)).mtime.getTime(),
    }))
    .sort((a, b) => b.mtime - a.mtime);
}

function findLatestSessionLog(projectFilter) {
  const projects = listProjects();
  const candidates = projectFilter
    ? projects.filter(p => p.name.toLowerCase().includes(projectFilter.toLowerCase()) ||
                           p.label.toLowerCase().includes(projectFilter.toLowerCase()))
    : projects;

  for (const project of candidates) {
    const dirPath = path.join(PROJECTS_DIR, project.name);
    try {
      const jsonlFiles = fs.readdirSync(dirPath)
        .filter(f => f.endsWith('.jsonl'))
        .map(f => ({
          path: path.join(dirPath, f),
          mtime: fs.statSync(path.join(dirPath, f)).mtime.getTime(),
        }))
        .sort((a, b) => b.mtime - a.mtime);
      if (jsonlFiles.length > 0) return jsonlFiles[0].path;
    } catch {
      continue;
    }
  }
  return null;
}

// --- CLI argument parsing ---
const args = process.argv.slice(2);
const listFlag = args.includes('--list');
const demoMode = args.includes('--demo');
const projectIndex = args.indexOf('--project');
const projectFilter = projectIndex !== -1 ? args[projectIndex + 1] : null;

if (demoMode && projectFilter) {
  console.warn('Warning: --project is ignored in --demo mode.');
}

if (listFlag) {
  const projects = listProjects();
  if (projects.length === 0) {
    console.log('No projects found in ~/.claude/projects/');
  } else {
    console.log('Available projects (most recent first):\n');
    projects.forEach(p => console.log(`  ${p.label}`));
  }
  process.exit(0);
}

const READ_TOOLS = new Set(['Read', 'Grep', 'Glob', 'NotebookRead', 'WebFetch', 'WebSearch', 'LSP']);
const WRITE_TOOLS = new Set(['Write', 'Edit', 'NotebookEdit', 'MultiEdit']);
const BASH_TOOLS = new Set(['Bash', 'BashOutput', 'KillShell']);

function detectToolCategory(name) {
  if (READ_TOOLS.has(name)) return 'read';
  if (WRITE_TOOLS.has(name)) return 'write';
  if (BASH_TOOLS.has(name)) return 'bash';
  if (name.startsWith('mcp__')) return 'mcp';
  return 'other';
}

function extractFilePath(input) {
  if (typeof input !== 'object' || input === null) return null;
  for (const field of ['file_path', 'path', 'filePath', 'notebook_path', 'target', 'file']) {
    if (typeof input[field] === 'string' && input[field]) return input[field];
  }
  return null;
}

function truncate(value, maxLen) {
  if (typeof value === 'string') return value.length > maxLen ? value.slice(0, maxLen) + '…' : value;
  if (Array.isArray(value) && value.length > 0) {
    const text = value.map(b => (typeof b === 'object' && b.text) ? b.text : '').join('');
    return truncate(text, maxLen);
  }
  return '';
}

function processEntry(entry, state, emit) {
  const ts = entry.timestamp ? new Date(entry.timestamp).getTime() : state.sessionStart;
  const base = { timestamp: ts, parentUuid: entry.parentUuid, uuid: entry.uuid };

  if (entry.isSidechain && state.currentSidechainAgentId === null) {
    state.currentSidechainAgentId = entry.uuid || `sidechain-${Date.now()}`;
    emit({ ...base, type: 'agent_spawn', data: { id: state.currentSidechainAgentId, name: 'sidechain' } });
  } else if (!entry.isSidechain && state.currentSidechainAgentId !== null) {
    emit({ ...base, type: 'agent_complete', data: { id: state.currentSidechainAgentId } });
    state.currentSidechainAgentId = null;
  }

  const agentId = state.currentSidechainAgentId ?? undefined;

  if (entry.type === 'user') {
    const content = entry.message?.content;
    if (typeof content === 'string' && content.trim()) {
      emit({ ...base, type: 'user_prompt', data: { text: truncate(content, 300) }, agentId });
    } else if (Array.isArray(content)) {
      const textBlocks = content.filter(b => b.type === 'text');
      if (textBlocks.length > 0) {
        const text = textBlocks.map(b => b.text || '').join(' ');
        emit({ ...base, type: 'user_prompt', data: { text: truncate(text, 300) }, agentId });
      }
      for (const block of content) {
        if (block.type === 'tool_result') {
          emit({
            ...base,
            type: 'tool_result',
            data: { tool_use_id: block.tool_use_id, isError: !!block.is_error, summary: truncate(block.content, 200) },
            agentId,
          });
        }
      }
    }
  }

  if (entry.type === 'assistant') {
    const content = entry.message?.content;
    if (!Array.isArray(content)) return;

    for (const block of content) {
      if (block.type === 'thinking') {
        emit({ ...base, type: 'thinking', data: { content: truncate(block.thinking, 300) }, agentId });
      } else if (block.type === 'tool_use') {
        const toolName = block.name || 'Unknown';
        const category = detectToolCategory(toolName);

        emit({ ...base, type: 'tool_call', uuid: block.id, data: { id: block.id, name: toolName, category }, agentId });

        if (toolName === 'Agent' || toolName === 'Task') {
          emit({
            ...base,
            type: 'agent_spawn',
            data: { id: block.id, name: block.input?.subagent_type || 'agent', description: truncate(block.input?.description, 100) },
            agentId,
          });
        }

        if (category === 'read' || category === 'write') {
          const filePath = extractFilePath(block.input);
          if (filePath) {
            emit({ ...base, type: 'file_operation', data: { path: filePath, op: category, toolName, toolCallId: block.id }, agentId });
          }
        }
      }
    }
  }

  if (entry.type === 'system') {
    emit({
      ...base,
      type: 'system',
      data: { subtype: entry.subtype, level: entry.level, content: truncate(entry.content, 200) },
      agentId,
    });
  }
}

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.url === '/api/events') {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const emit = (ev) => res.write(`data: ${JSON.stringify(ev)}\n\n`);
    const keepalive = setInterval(() => res.write(': ping\n\n'), 20_000);

    if (demoMode) {
      const cleanup = startDemoStream(emit);
      req.on('close', () => {
        cleanup();
        clearInterval(keepalive);
        res.end();
      });
      return;
    }

    const logPath = findLatestSessionLog(projectFilter);
    if (!logPath) {
      console.log('No session log found — waiting for events.');
      res.write(': no log found, waiting\n\n');
      req.on('close', () => { clearInterval(keepalive); res.end(); });
      return;
    }

    const state = { currentSidechainAgentId: null, sessionStart: Date.now() };
    let offset = fs.statSync(logPath).size;
    let lineBuffer = '';

    const drain = () => {
      let stat;
      try { stat = fs.statSync(logPath); } catch { return; }
      if (stat.size < offset) { offset = 0; lineBuffer = ''; }
      if (stat.size === offset) return;

      const stream = fs.createReadStream(logPath, { start: offset, end: stat.size - 1 });
      stream.on('data', (chunk) => { lineBuffer += chunk.toString('utf-8'); });
      stream.on('end', () => {
        offset = stat.size;
        const lines = lineBuffer.split('\n');
        lineBuffer = lines.pop() ?? '';
        for (const line of lines) {
          if (!line.trim()) continue;
          try { processEntry(JSON.parse(line), state, emit); } catch { /* skip malformed */ }
        }
      });
    };

    const watcher = fs.watch(logPath, { persistent: true }, drain);

    req.on('close', () => {
      watcher.close();
      clearInterval(keepalive);
      res.end();
    });
  } else if (req.url === '/api/status') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      connected: true,
      logPath: findLatestSessionLog(projectFilter),
      eventCount: 0,
    }));
  } else {
    res.writeHead(404);
    res.end();
  }
});

server.listen(PORT, () => {
  console.log(`Claude Code Visualizer Server running on port ${PORT}`);
  if (demoMode) {
    console.log('Demo mode active — streaming synthetic events.');
    return;
  }
  if (projectFilter) console.log(`Project filter: "${projectFilter}"`);
  const logPath = findLatestSessionLog(projectFilter);
  if (logPath) {
    console.log(`Tailing session log: ${logPath}`);
  } else {
    if (projectFilter) console.log(`No session log found for project "${projectFilter}"`);
    else console.log('No session log found');
  }
});
