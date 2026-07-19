import type {
  ChatRequest, ChatResponse,
  MemoryEpisode, SemanticPattern, ProceduralAdaptation,
} from "./types";

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "";

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string })?.error ?? `Erreur API ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export async function sendChat(userId: string, message: string): Promise<ChatResponse> {
  return apiFetch<ChatResponse>("/api/chat", {
    method: "POST",
    body: JSON.stringify({ user_id: userId, message } satisfies ChatRequest),
  });
}

export async function getEpisodes(userId: string): Promise<MemoryEpisode[]> {
  return apiFetch<MemoryEpisode[]>(`/api/memory/episodes/${userId}`);
}

export async function getPatterns(userId: string): Promise<SemanticPattern[]> {
  return apiFetch<SemanticPattern[]>(`/api/memory/patterns/${userId}`);
}

export async function getAdaptations(userId: string): Promise<ProceduralAdaptation[]> {
  return apiFetch<ProceduralAdaptation[]>(`/api/memory/adaptations/${userId}`);
}
