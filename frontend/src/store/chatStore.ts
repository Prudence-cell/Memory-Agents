import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface Message {
  id: string;
  role: "user" | "agent";
  content: string;
  timestamp: number;
  memoryTags?: string[];
}

export interface Session {
  id: string;
  preview: string;
  date: number;
}

interface ChatStore {
  userId: string;
  messages: Message[];
  sessions: Session[];
  currentSessionId: string | null;
  isLoading: boolean;
  episodeCount: number;
  patternCount: number;
  adaptationCount: number;
  addMessage: (msg: Omit<Message, "id">) => void;
  setLoading: (v: boolean) => void;
  addSession: (s: Session) => void;
  setCurrentSession: (id: string) => void;
  clearMessages: () => void;
  setMemoryCounts: (ep: number, pa: number, ad: number) => void;
}

export const useChatStore = create<ChatStore>()(
  persist(
    (set) => ({
      userId: "user-001",
      messages: [],
        sessions: [],
        currentSessionId: null,
      isLoading: false,
      episodeCount: 0,
      patternCount: 0,
      adaptationCount: 0,
      addMessage: (msg) => set((s) => ({ messages: [...s.messages, { ...msg, id: crypto.randomUUID() }] })),
      setLoading: (v) => set({ isLoading: v }),
      addSession: (session) => set((s) => ({ sessions: [session, ...s.sessions] })),
      setCurrentSession: (id) => set({ currentSessionId: id }),
      clearMessages: () => set({ messages: [] }),
      setMemoryCounts: (ep, pa, ad) => set({ episodeCount: ep, patternCount: pa, adaptationCount: ad }),
    }),
    {
      name: "memory-agent-store",
      partialize: (state) => ({
        sessions: state.sessions,
        messages: state.messages,
        currentSessionId: state.currentSessionId,
      }),
    }
  )
);
