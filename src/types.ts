export interface Tool {
  id: string;
  name: string;
  category: 'read' | 'write' | 'bash' | 'mcp' | 'other';
  timestamp: number;
}

export interface Agent {
  id: string;
  name: string;
  parentId?: string;
  status: 'active' | 'idle' | 'complete';
  startTime: number;
  endTime?: number;
}

export interface FileOperation {
  id: string;
  type: 'read' | 'write';
  path: string;
  timestamp: number;
  agentId?: string;
}

export interface SessionEvent {
  type:
    | 'agent_spawn'
    | 'agent_complete'
    | 'tool_call'
    | 'tool_result'
    | 'file_operation'
    | 'thinking'
    | 'user_prompt'
    | 'system'
    | 'idle';
  timestamp: number;
  data: Record<string, unknown>;
  agentId?: string;
  parentUuid?: string;
  uuid?: string;
  receivedAt?: number;
}

export interface Session {
  id: string;
  startTime: number;
  events: SessionEvent[];
  agents: Map<string, Agent>;
  tools: Map<string, Tool>;
  fileOperations: FileOperation[];
}