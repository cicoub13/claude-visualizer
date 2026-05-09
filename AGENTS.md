# Claude Code Visualizer — Instructions for AI agents

## Tech stack

- **Frontend**: React 18 + TypeScript + Vite, animated SVG rendering via `framer-motion`
- **Backend**: vanilla Node.js server (`server/index.js`), port 3001
- **Transport**: Server-Sent Events (SSE) — the frontend opens an `EventSource` on `http://localhost:3001/api/events`

No Three.js dependency. The scene is a fullscreen `<svg>` with nodes positioned in concentric rings.

## Structure

```
src/
├── main.tsx               # React entry point
├── App.tsx                # Root component — SSE connection, event TTL
├── types.ts               # TypeScript interfaces (SessionEvent, Agent, Tool, FileOperation)
├── theme.ts               # Color palette and layout constants (radii, sizes)
└── components/
    ├── Scene.tsx           # Main SVG — ring position calculation, Bézier links
    ├── AgentNode.tsx       # Agent node (colored circle)
    ├── ToolOrb.tsx         # Tool node (diamond colored by category)
    ├── FileNode.tsx        # File node (rectangle, green=read, orange=write)
    └── ControlPanel.tsx    # Bottom overlay — play/pause button, event counter

server/
└── index.js               # Parses .jsonl files from ~/.claude/projects and streams via SSE
```

## Key conventions

- **Positions**: `ringPos()` in `Scene.tsx` places nodes in a ring with deterministic jitter based on id.
- **Colors**: everything goes through `theme.ts` — do not hardcode colors in components.
- **TTL**: events expire after `ELEMENT_TTL_MS` (8 s) in `App.tsx`.
- **Tool categories**: `read | write | bash | mcp | other` — defined in `server/index.js` (`READ_TOOLS`, `WRITE_TOOLS`, `BASH_TOOLS`).

## Usage

```bash
npm run server   # Backend on :3001
npm run dev      # Frontend on :5173
```

## Server options

```bash
node server/index.js --list                    # List available projects
node server/index.js --project <name>          # Target a specific project
node server/index.js --demo                    # Synthetic event loop (no real session needed)
```

The demo scenario lives in `server/demo.js` — edit it to change the scripted run.

## Do not modify without reason

- The SVG viewBox (`-700 -520 1400 1040`) is calibrated for the radii defined in `theme.ts`.
- CORS is intentionally open (`*`) — this is a local dev tool.
