"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useChatStore } from "../store/chatStore";
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

function ThinkingAnimation({ epCount, paCount }: { epCount: number | string; paCount: number | string }) {
  return (
    <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, padding: "14px 16px", marginTop: 8, fontSize: 12 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--muted)", marginBottom: 10, fontSize: 11, fontWeight: 500 }}>
        <div className="pulse-dot" style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--cyan)" }} />
        Consultation de la memoire en cours...
      </div>
      {[
        { label: "Episodique",  color: "var(--indigo)", w: "100%", status: `${epCount} episodes`, statusColor: "var(--green)", delay: "0.1s" },
        { label: "Semantique",  color: "var(--cyan)",   w: "85%",  status: `${paCount} patterns`, statusColor: "var(--green)", delay: "0.5s" },
        { label: "Procedurale", color: "var(--green)",  w: "60%",  status: "adapte...",            statusColor: "var(--cyan)",  delay: "0.9s" },
      ].map((layer) => (
        <div key={layer.label} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
          <span style={{ width: 100, fontSize: 11, fontWeight: 500, color: layer.color, flexShrink: 0 }}>{layer.label}</span>
          <div style={{ flex: 1, height: 4, background: "var(--border)", borderRadius: 99, overflow: "hidden" }}>
            <div style={{ height: "100%", borderRadius: 99, background: layer.color, animation: `fill-bar 1.2s ease-out ${layer.delay} both`, ["--target-w" as string]: layer.w }} />
          </div>
          <span style={{ fontSize: 10, fontFamily: "JetBrains Mono", color: layer.statusColor, width: 90, flexShrink: 0 }}>
            {layer.status}
          </span>
        </div>
      ))}
    </div>
  );
}

function MemoryTags({ tags }: { tags: string[] }) {
  const colors = [
    { bg: "rgba(99,102,241,0.08)", color: "var(--indigo-l)", border: "rgba(99,102,241,0.18)" },
    { bg: "rgba(34,211,238,0.08)", color: "var(--cyan)",     border: "rgba(34,211,238,0.18)" },
    { bg: "rgba(74,222,128,0.08)", color: "var(--green)",    border: "rgba(74,222,128,0.18)" },
  ];
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginTop: 8 }}>
      {tags.filter(Boolean).map((tag, i) => {
        const c = colors[i % colors.length];
        return <span key={tag} style={{ fontSize: 10, fontFamily: "JetBrains Mono", padding: "2px 8px", borderRadius: 4, background: c.bg, color: c.color, border: `1px solid ${c.border}` }}>{tag}</span>;
      })}
    </div>
  );
}

function formatTime(ts: number) {
  return new Date(ts).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}
function formatSessionDate(ts: number) {
  const diff = Date.now() - ts;
  if (diff < 1000 * 60 * 60 * 24) return "Aujourd'hui";
  if (diff < 1000 * 60 * 60 * 48) return "Hier";
  return new Date(ts).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

// Helper pour extraire un tableau depuis n'importe quel format de reponse
function toArray(data: any): any[] {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.data)) return data.data;
  if (data && Array.isArray(data.episodes)) return data.episodes;
  if (data && Array.isArray(data.patterns)) return data.patterns;
  if (data && Array.isArray(data.adaptations)) return data.adaptations;
  return [];
}

export default function ChatPage() {
  const {
    userId, messages, sessions, currentSessionId, isLoading,
    addMessage, setLoading, addSession, setCurrentSession, clearMessages,
  } = useChatStore();

  const [input, setInput] = useState("");
  const [showThinking, setShowThinking] = useState(false);
  const [liveEp, setLiveEp] = useState<number>(0);
  const [livePa, setLivePa] = useState<number>(0);
  const [liveAd, setLiveAd] = useState<number>(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  async function refreshCounts() {
    try {
      const [epRes, paRes, adRes] = await Promise.all([
        fetch(`http://localhost:3001/api/memory/episodes/${userId}`).then(r => r.json()),
        fetch(`http://localhost:3001/api/memory/patterns/${userId}`).then(r => r.json()),
        fetch(`http://localhost:3001/api/memory/adaptations/${userId}`).then(r => r.json()),
      ]);
      setLiveEp(toArray(epRes).length);
      setLivePa(toArray(paRes).length);
      setLiveAd(toArray(adRes).length);
    } catch {}
  }

  useEffect(() => { refreshCounts(); }, [userId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, showThinking]);

  function handleInputChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    setInput(e.target.value);
    e.target.style.height = "auto";
    e.target.style.height = Math.min(e.target.scrollHeight, 120) + "px";
  }

  async function handleSend() {
    const text = input.trim();
    if (!text || isLoading) return;
    setInput("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
    addMessage({ role: "user", content: text, timestamp: Date.now() });
    setLoading(true);
    setShowThinking(true);
    try {
      const res = await fetch("http://localhost:3001/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: userId, message: text }),
      });
      const data = await res.json();

      // Charger les vrais patterns pour les memory tags
      let memoryTags: string[] = [];
      try {
        const paRes = await fetch(`http://localhost:3001/api/memory/patterns/${userId}`).then(r => r.json());
        const pats = toArray(paRes);
        if (pats.length > 0) {
          memoryTags = pats.slice(0, 3).map((p: any) => (p.pattern_name || "").replace(/\s+/g, "_").toLowerCase()).filter(Boolean);
        }
      } catch {}

      setShowThinking(false);
      addMessage({ role: "agent", content: data.response, timestamp: Date.now(), memoryTags });
      refreshCounts();
    } catch {
      setShowThinking(false);
      addMessage({ role: "agent", content: "Erreur de connexion.", timestamp: Date.now() });
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  }

  function handleNewSession() {
    const id = crypto.randomUUID();
    addSession({ id, preview: "Nouvelle session", date: Date.now() });
    setCurrentSession(id);
    clearMessages();
  }

  return (
    <div style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg)" }}>
      <nav style={{ width: 260, minWidth: 260, background: "var(--surface)", borderRight: "1px solid var(--border)", display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <div style={{ padding: "20px 16px 14px", borderBottom: "1px solid var(--border)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
            <div style={{ width: 32, height: 32, borderRadius: 8, background: "linear-gradient(135deg, var(--indigo), var(--cyan))", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, boxShadow: "var(--glow)" }}>🧠</div>
            <span style={{ fontSize: 15, fontWeight: 700, letterSpacing: "-0.02em" }}>MemoryAgent</span>
            <span style={{ marginLeft: "auto", fontSize: 10, fontWeight: 600, background: "rgba(99,102,241,0.15)", color: "var(--indigo-l)", padding: "2px 7px", borderRadius: 99, border: "1px solid rgba(99,102,241,0.3)" }}>BETA</span>
          </div>
          <button onClick={handleNewSession} style={{ width: "100%", padding: "9px 12px", background: "rgba(99,102,241,0.1)", border: "1px solid rgba(99,102,241,0.25)", borderRadius: 8, color: "var(--indigo-l)", fontSize: 13, fontWeight: 500, cursor: "pointer", display: "flex", alignItems: "center", gap: 8, fontFamily: "Inter, sans-serif" }}>
            + Nouvelle session
          </button>
        </div>

        <div style={{ padding: "12px 16px 6px", fontSize: 10, fontWeight: 600, color: "var(--muted)", letterSpacing: ".08em", textTransform: "uppercase" }}>Sessions recentes</div>

        <div style={{ overflowY: "auto", flex: 1, padding: "4px 8px" }}>
          {sessions.map((s) => {
            const active = s.id === currentSessionId;
            return (
              <div key={s.id} onClick={() => setCurrentSession(s.id)} style={{ padding: "10px", borderRadius: 8, cursor: "pointer", marginBottom: 2, display: "flex", alignItems: "flex-start", gap: 10, background: active ? "rgba(99,102,241,0.12)" : "transparent", border: active ? "1px solid rgba(99,102,241,0.2)" : "1px solid transparent" }}>
                <div style={{ width: 8, height: 8, borderRadius: "50%", marginTop: 4, flexShrink: 0, background: active ? "var(--green)" : "var(--dim)", boxShadow: active ? "0 0 6px var(--green)" : "none" }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 500, marginBottom: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{s.preview}</div>
                  <div style={{ display: "flex", gap: 3, margin: "4px 0" }}>
                    {["var(--indigo)", "var(--cyan)", "var(--green)"].map((c, i) => (
                      <div key={i} style={{ flex: 1, height: 3, borderRadius: 99, background: active ? c : "var(--dim)" }} />
                    ))}
                  </div>
                  <div style={{ fontSize: 10, color: "var(--dim)" }}>{formatSessionDate(s.date)}</div>
                </div>
              </div>
            );
          })}
        </div>

        <div style={{ padding: "12px 16px", borderTop: "1px solid var(--border)" }}>
          <Link href="/dashboard" style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", borderRadius: 8, background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--muted)", fontSize: 12, textDecoration: "none" }}>
            🧠 Voir la memoire
          </Link>
        </div>
      </nav>

      <main style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", minWidth: 0 }}>
        <div style={{ padding: "14px 24px", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", gap: 12, background: "rgba(9,9,11,0.9)", backdropFilter: "blur(8px)", flexShrink: 0 }}>
          <div style={{ width: 28, height: 28, borderRadius: 7, background: "linear-gradient(135deg, var(--indigo), var(--cyan))", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, boxShadow: "var(--glow)" }}>🧠</div>
          <div>
            <div style={{ fontSize: 14, fontWeight: 600 }}>Session active</div>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>Utilisateur connu - {livePa} patterns actifs</div>
          </div>
          <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
            {[
              { label: `${liveEp} episodes`,    bg: "rgba(99,102,241,0.1)",  color: "var(--indigo-l)", border: "rgba(99,102,241,0.25)" },
              { label: `${livePa} patterns`,    bg: "rgba(34,211,238,0.08)", color: "var(--cyan)",     border: "rgba(34,211,238,0.2)"  },
              { label: `${liveAd} adaptations`, bg: "rgba(74,222,128,0.08)", color: "var(--green)",    border: "rgba(74,222,128,0.2)"  },
            ].map((b) => (
              <span key={b.label} style={{ display: "flex", alignItems: "center", gap: 5, padding: "4px 10px", borderRadius: 99, fontSize: 11, fontWeight: 500, background: b.bg, color: b.color, border: `1px solid ${b.border}` }}>
                <span style={{ width: 6, height: 6, borderRadius: "50%", background: "currentColor", display: "inline-block" }} />
                {b.label}
              </span>
            ))}
          </div>
        </div>

        <div style={{ flex: 1, overflowY: "auto", overflowX: "hidden", padding: "24px", display: "flex", flexDirection: "column", gap: 20 }}>
          {messages.length === 0 && (
            <div style={{ margin: "auto", textAlign: "center", color: "var(--muted)" }}>
              <div style={{ fontSize: 40, marginBottom: 12 }}>🧠</div>
              <div style={{ fontSize: 16, fontWeight: 600, color: "var(--text)", marginBottom: 6 }}>MemoryAgent pret</div>
              <div style={{ fontSize: 13 }}>Pose ta premiere question. L'agent se souvient de toi.</div>
            </div>
          )}
          {messages.map((msg) => {
            const isUser = msg.role === "user";
            return (
              <div key={msg.id} style={{ display: "flex", gap: 12, flexDirection: isUser ? "row-reverse" : "row", maxWidth: "85%", width: "100%", alignSelf: isUser ? "flex-end" : "flex-start", minWidth: 0 }}>
                <div style={{ width: 32, height: 32, borderRadius: 8, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, background: isUser ? "var(--surface2)" : "linear-gradient(135deg, var(--indigo), var(--cyan))", border: isUser ? "1px solid var(--border)" : "none", boxShadow: isUser ? "none" : "var(--glow)" }}>
                  {isUser ? "👤" : "🧠"}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6, fontSize: 11, color: "var(--muted)", justifyContent: isUser ? "flex-end" : "flex-start" }}>
                    <span style={{ fontWeight: 600, color: "var(--text)" }}>{isUser ? "Vous" : "MemoryAgent"}</span>
                    <span style={{ color: "var(--dim)" }}>{formatTime(msg.timestamp)}</span>
                  </div>
                  <div style={{ padding: "12px 16px", borderRadius: isUser ? "12px 4px 12px 12px" : "4px 12px 12px 12px", fontSize: 14, lineHeight: 1.6, background: isUser ? "rgba(99,102,241,0.15)" : "var(--surface2)", border: isUser ? "1px solid rgba(99,102,241,0.25)" : "1px solid var(--border)", wordBreak: "break-word", overflowWrap: "break-word", minWidth: 0 }}>
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        table: ({node, ...props}) => <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 12, marginTop: 8, display: "block", overflowX: "auto" }} {...props} />,
                        th: ({node, ...props}) => <th style={{ border: "1px solid var(--border)", padding: "4px 8px", background: "var(--surface)", color: "var(--indigo-l)", whiteSpace: "nowrap" }} {...props} />,
                        td: ({node, ...props}) => <td style={{ border: "1px solid var(--border)", padding: "4px 8px" }} {...props} />,
                      }}
                    >
                      {msg.content}
                    </ReactMarkdown>
                    {!isUser && msg.memoryTags && msg.memoryTags.length > 0 && <MemoryTags tags={msg.memoryTags} />}
                  </div>
                </div>
              </div>
            );
          })}
          {showThinking && (
            <div style={{ display: "flex", gap: 12, maxWidth: "85%" }}>
              <div style={{ width: 32, height: 32, borderRadius: 8, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, background: "linear-gradient(135deg, var(--indigo), var(--cyan))", boxShadow: "var(--glow)" }}>🧠</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 6 }}>
                  <span style={{ fontWeight: 600, color: "var(--text)" }}>MemoryAgent</span>
                </div>
                <ThinkingAnimation epCount={liveEp || "..."} paCount={livePa || "..."} />
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <div style={{ padding: "16px 24px 20px", borderTop: "1px solid var(--border)", background: "var(--bg)", flexShrink: 0 }}>
          <div style={{ display: "flex", gap: 10, alignItems: "flex-end", background: "var(--surface2)", border: "1px solid var(--border)", borderRadius: 12, padding: "10px 12px", opacity: isLoading ? 0.6 : 1 }}>
            <textarea ref={textareaRef} value={input} onChange={handleInputChange} onKeyDown={handleKeyDown} disabled={isLoading} placeholder="Pose ta question..." rows={1} style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: "var(--text)", fontSize: 14, fontFamily: "Inter, sans-serif", resize: "none", minHeight: 22, maxHeight: 120 }} />
            <button onClick={handleSend} disabled={isLoading || !input.trim()} style={{ width: 34, height: 34, borderRadius: 8, background: input.trim() && !isLoading ? "var(--indigo)" : "var(--dim)", border: "none", cursor: input.trim() && !isLoading ? "pointer" : "not-allowed", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, flexShrink: 0 }}>&#x2191;</button>
          </div>
          <div style={{ display: "flex", gap: 16, marginTop: 8, fontSize: 11, color: "var(--dim)" }}>
            <span>Entree pour Envoyer</span>
            <span>Shift+Entree Nouvelle ligne</span>
            <span style={{ marginLeft: "auto" }}>Session active - Memoire chargee</span>
          </div>
        </div>
      </main>
    </div>
  );
}
