export interface ChatRequest {
  user_id: string;
  message: string;
}

export interface ChatResponse {
  response: string;
  session_id: string;
}

export interface MemoryEpisode {
  id: string;
  user_id: string;
  session_id: string;
  timestamp: number;
  message: string;
  response: string;
}

export interface SemanticPattern {
  id: string;
  user_id: string;
  pattern_name: string;
  confidence: number;
  last_updated: number;
}

export interface ProceduralAdaptation {
  id: string;
  user_id: string;
  behavior_rule: string;
  activation_count: number;
}
