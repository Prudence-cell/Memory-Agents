"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { getEpisodes, getPatterns, getAdaptations } from "../../lib/api";
import type { MemoryEpisode, SemanticPattern, ProceduralAdaptation } from "../../lib/types";

const USER_ID = "user-001";

/* ─────────────────────────────────────
   CONFIDENCE RING
───────────────────────────────────── */
function ConfidenceRing({ confidence }: { confidence: number }) {
  const r = 20;
  const circ = 2 * Math.PI * r; // 125.6
  const offset = circ - (confidence / 100) * circ;
  const color = confidence >= 80 ? "var(--cyan)" : confidence >= 50 ? "var(--amber)" : "var(--rose)";

  return (
    <div style={{ position: "relative", width: 52, height: 52, flexShrink: 0 }}>
      <svg width="52" height="52" viewBox="0 0 52 52" style={{ transform: "rotate(-90deg)" }}>
        <circle cx="26" cy="26" r={r} fill="none" stroke="var(--border)" strokeWidth="4" />
        <circle
          cx="26" cy="26" r={r} fill="none"
          stroke={color} strokeWidth="4" strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 1.2s cubic-bezier(.4,0,.2,1)" }}
        />
      </svg>
      <div style={{
        position: "absolute", inset: 0,
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: 11, fontWeight: 700, fontFamily: "JetBrains Mono",
        color,
      }}>
        {confidence}%
      </div>
    </div>
  );
}

/* ─────────────────────────────────────
   DECAY VISUALIZER
───────────────────────────────────── */
function DecayVisualizer() {
  const days = [
    { j: "J0",  pct: 100, color: "var(--cyan)" },
    { j: "J1",  pct: 90,  color: "var(--indigo-l)" },
    { j: "J2",  pct: 81,  color: "var(--indigo-l)" },
    { j: "J3",  pct: 73,  color: "var(--amber)" },
    { j: "J4",  pct: 66,  color: "var(--amber)" },
    { j: "J5",  pct: 59,  color: "var(--amber)" },
    { j: "J6",  pct: 53,  color: "var(--rose)" },
    { j: "J7",  pct: 48,  color: "var(--rose)" },
    { j: "J8",  pct: 35,  color: "var(--rose)" },
    { j: "J9",  pct: 20,  color: "var(--rose)" },
    { j: "J10", pct: 0,   color: "var(--dim)" },
  ];

  return (
    <div style={{
      marginTop: 24, background: "var(--surface)",
      border: "1px solid var(--border)", borderRadius: 12, padding: 20,
    }}>
      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4, display: "flex", alignItems: "center", gap: 8 }}>
        📉 Decay — Oubli intelligent
      </div>
      <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 16 }}>
        Les patterns perdent 10% de confiance par jour. Sous 20%, ils sont supprimés automatiquement.
      </div>
      <div style={{ display: "flex", alignItems: "flex-end", height: 70, borderBottom: "1px solid var(--border)", marginBottom: 8, gap: 2 }}>
        {days.map((d) => (
          <div key={d.j} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
            <div style={{
              width: "80%", borderRadius: "4px 4px 0 0",
              height: d.pct === 0 ? 4 : `${(d.pct / 100) * 56}px`,
              background: d.pct === 0 ? "var(--dim)" : d.color,
              transition: "height .8s ease-out",
            }} />
          </div>
        ))}
      </div>
      <div style={{ display: "flex", gap: 2 }}>
        {days.map((d) => (
          <div key={d.j} style={{ flex: 1, textAlign: "center", fontSize: 9, color: "var(--muted)", fontFamily: "JetBrains Mono" }}>
            {d.j}<br />{d.pct === 0 ? "🗑" : `${d.pct}%`}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────
   PAGE DASHBOARD
───────────────────────────────────── */
export default function DashboardPage() {
  const [tab, setTab] = useState<"ep" | "se" | "pr">("ep");
  const [compareMode, setCompareMode] = useState(false);
  const [episodes, setEpisodes] = useState<MemoryEpisode[]>([]);
  const [patterns, setPatterns] = useState<SemanticPattern[]>([]);
  const [adaptations, setAdaptations] = useState<ProceduralAdaptation[]>([]);
  const [search, setSearch] = useState("");

  useEffect(() => {
  getEpisodes(USER_ID).then((data) => {
    const arr = Array.isArray(data) ? data : (data as any).data ?? [];
    setEpisodes(arr);
  }).catch(() => {});
  getPatterns(USER_ID).then((data) => {
    const arr = Array.isArray(data) ? data : (data as any).data ?? [];
    setPatterns(arr);
  }).catch(() => {});
  getAdaptations(USER_ID).then((data) => {
    const arr = Array.isArray(data) ? data : (data as any).data ?? [];
    setAdaptations(arr);
  }).catch(() => {});
}, []);

  const filteredEpisodes = episodes.filter(
    (e) => e.message.toLowerCase().includes(search.toLowerCase()) ||
            e.response.toLowerCase().includes(search.toLowerCase())
  );

  function formatTime(ts: number) {
    const d = new Date(ts);
    return d.toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  }

  function confidenceBadge(c: number) {
    if (c >= 80) return { label: "Fiable", bg: "rgba(74,222,128,0.1)", color: "var(--green)", border: "rgba(74,222,128,0.2)" };
    if (c >= 50) return { label: "Incertain", bg: "rgba(251,191,36,0.1)", color: "var(--amber)", border: "rgba(251,191,36,0.2)" };
    return { label: "⚠ Déclin", bg: "rgba(244,63,94,0.08)", color: "var(--rose)", border: "rgba(244,63,94,0.15)" };
  }

  const TABS = [
    { id: "ep" as const, label: "📖 Épisodique", count: episodes.length || 12, activeStyle: { background: "rgba(99,102,241,0.12)", border: "rgba(99,102,241,0.3)", color: "var(--indigo-l)" } },
    { id: "se" as const, label: "🔍 Sémantique", count: patterns.length || 4, activeStyle: { background: "rgba(34,211,238,0.08)", border: "rgba(34,211,238,0.25)", color: "var(--cyan)" } },
    { id: "pr" as const, label: "⚙️ Procédurale", count: adaptations.length || 2, activeStyle: { background: "rgba(74,222,128,0.08)", border: "rgba(74,222,128,0.25)", color: "var(--green)" } },
  ];

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", color: "var(--text)", fontFamily: "Inter, sans-serif" }}>

      {/* TOPBAR */}
      <div style={{
        padding: "14px 28px", borderBottom: "1px solid var(--border)",
        display: "flex", alignItems: "center", gap: 14,
        background: "var(--surface)", position: "sticky", top: 0, zIndex: 10,
      }}>
        <div style={{
          width: 34, height: 34, borderRadius: 9,
          background: "linear-gradient(135deg, var(--indigo), var(--cyan))",
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 17, boxShadow: "var(--glow)", flexShrink: 0,
        }}>🧠</div>
        <div>
          <div style={{ fontSize: 16, fontWeight: 700, letterSpacing: "-0.02em" }}>Memory Dashboard</div>
          <div style={{ fontSize: 12, color: "var(--muted)" }}>user-001 · Session active</div>
        </div>

        {/* Toggle comparaison */}
        <button onClick={() => setCompareMode(!compareMode)} style={{
          marginLeft: "auto", display: "flex", alignItems: "center", gap: 10,
          background: compareMode ? "rgba(99,102,241,0.12)" : "var(--surface2)",
          border: `1px solid ${compareMode ? "rgba(99,102,241,0.4)" : "var(--border)"}`,
          borderRadius: 8, padding: "6px 12px", fontSize: 12, fontWeight: 500,
          cursor: "pointer", color: compareMode ? "var(--indigo-l)" : "var(--muted)",
          fontFamily: "Inter, sans-serif", transition: "all .2s",
        }}>
          <span>⚡ Mode comparaison S1 vs S5</span>
          <div style={{
            width: 32, height: 18, borderRadius: 99,
            background: compareMode ? "var(--indigo)" : "var(--border2)",
            position: "relative", transition: "background .2s",
          }}>
            <div style={{
              position: "absolute", width: 12, height: 12, borderRadius: "50%",
              background: compareMode ? "#fff" : "var(--muted)",
              top: 3, left: compareMode ? 17 : 3, transition: "all .2s",
            }} />
          </div>
        </button>

        <Link href="/" style={{
          display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--muted)",
          background: "var(--surface2)", border: "1px solid var(--border)",
          borderRadius: 8, padding: "6px 12px", textDecoration: "none",
        }}>
          ← Retour au chat
        </Link>
      </div>

      <div style={{ padding: "28px", maxWidth: 1100, margin: "0 auto" }}>

        {/* MODE COMPARAISON */}
        {compareMode && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 24 }}>
            {[
              {
                header: "❌ Session 1 — Utilisateur inconnu",
                hBg: "rgba(244,63,94,0.05)", hColor: "var(--rose)",
                metrics: [
                  ["Épisodes", "0", "bad"], ["Patterns détectés", "0", "bad"],
                  ["Adaptations actives", "0", "bad"], ["Questions posées", "3 questions", "bad"],
                  ["Temps de réponse", "~8s", "neut"], ["Score pertinence", "42%", "bad"],
                  ["Mémoire utilisée", "Aucune", "bad"],
                ],
              },
              {
                header: "✅ Session 5 — Utilisateur connu",
                hBg: "rgba(74,222,128,0.05)", hColor: "var(--green)",
                metrics: [
                  ["Épisodes", "12", "good"], ["Patterns détectés", "4 patterns", "good"],
                  ["Adaptations actives", "2 actives", "good"], ["Questions posées", "0 — réponse directe", "good"],
                  ["Temps de réponse", "~2s", "good"], ["Score pertinence", "94%", "good"],
                  ["Mémoire utilisée", "3 couches actives", "good"],
                ],
              },
            ].map((col) => (
              <div key={col.header} style={{ background: "var(--surface2)", border: "1px solid var(--border)", borderRadius: 12, overflow: "hidden" }}>
                <div style={{ padding: "12px 16px", borderBottom: "1px solid var(--border)", fontSize: 12, fontWeight: 600, background: col.hBg, color: col.hColor }}>
                  {col.header}
                </div>
                <div style={{ padding: 16 }}>
                  {col.metrics.map(([key, val, type]) => (
                    <div key={key} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid var(--border)", fontSize: 13 }}>
                      <span style={{ color: "var(--muted)" }}>{key}</span>
                      <span style={{
                        fontWeight: 600, fontFamily: "JetBrains Mono",
                        color: type === "good" ? "var(--green)" : type === "bad" ? "var(--rose)" : "var(--text)",
                      }}>{val}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* TABS */}
        {!compareMode && (
          <>
            <div style={{ display: "flex", gap: 4, marginBottom: 24 }}>
              {TABS.map((t) => {
                const active = tab === t.id;
                return (
                  <button key={t.id} onClick={() => setTab(t.id)} style={{
                    padding: "8px 18px", borderRadius: 8, fontSize: 13, fontWeight: 500,
                    cursor: "pointer", display: "flex", alignItems: "center", gap: 7,
                    fontFamily: "Inter, sans-serif", transition: "all .15s",
                    background: active ? t.activeStyle.background : "transparent",
                    border: `1px solid ${active ? t.activeStyle.border : "transparent"}`,
                    color: active ? t.activeStyle.color : "var(--muted)",
                  }}>
                    {t.label}
                    <span style={{
                      fontSize: 10, padding: "1px 6px", borderRadius: 99,
                      background: "currentColor", color: "var(--bg)", fontWeight: 700, opacity: 0.85,
                    }}>{t.count}</span>
                  </button>
                );
              })}
            </div>

            {/* ── ÉPISODIQUE ── */}
            {tab === "ep" && (
              <div>
                <div style={{ display: "flex", gap: 10, marginBottom: 18 }}>
                  <input
                    value={search} onChange={(e) => setSearch(e.target.value)}
                    placeholder="Rechercher dans les épisodes…"
                    style={{
                      flex: 1, background: "var(--surface2)", border: "1px solid var(--border)",
                      borderRadius: 8, padding: "8px 12px", color: "var(--text)", fontSize: 13,
                      fontFamily: "Inter, sans-serif", outline: "none",
                    }}
                  />
                </div>
                <div>
                  {filteredEpisodes.map((ep) => (
                    <div key={ep.id}>
                      {/* Message user */}
                      <div style={{ display: "flex", gap: 16, padding: "14px 0", borderBottom: "1px solid var(--border)" }}>
                        <div style={{ width: 70, flexShrink: 0, textAlign: "right", fontSize: 10, color: "var(--muted)", fontFamily: "JetBrains Mono", paddingTop: 2 }}>
                          {formatTime(ep.timestamp)}
                        </div>
                        <div style={{ width: 1, background: "var(--border)", flexShrink: 0, margin: "0 4px", position: "relative" }}>
                          <div style={{ position: "absolute", top: 2, left: -4, width: 9, height: 9, borderRadius: "50%", background: "var(--indigo)", border: "2px solid var(--bg)" }} />
                        </div>
                        <div>
                          <div style={{ fontSize: 11, fontWeight: 600, color: "var(--indigo-l)", marginBottom: 4 }}>👤 Vous</div>
                          <div style={{ fontSize: 13, lineHeight: 1.5 }}>{ep.message}</div>
                        </div>
                      </div>
                      {/* Réponse agent */}
                      <div style={{ display: "flex", gap: 16, padding: "14px 0", borderBottom: "1px solid var(--border)" }}>
                        <div style={{ width: 70, flexShrink: 0 }} />
                        <div style={{ width: 1, background: "var(--border)", flexShrink: 0, margin: "0 4px", position: "relative" }}>
                          <div style={{ position: "absolute", top: 2, left: -4, width: 9, height: 9, borderRadius: "50%", background: "var(--cyan)", border: "2px solid var(--bg)" }} />
                        </div>
                        <div>
                          <div style={{ fontSize: 11, fontWeight: 600, color: "var(--cyan)", marginBottom: 4 }}>🧠 MemoryAgent</div>
                          <div style={{ fontSize: 13, lineHeight: 1.5, color: "var(--muted)" }}>{ep.response}</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ── SÉMANTIQUE ── */}
            {tab === "se" && (
              <div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 14 }}>
                  {patterns.map((p) => {
                    const badge = confidenceBadge(p.confidence * 100);
                    return (
                      <div key={p.id} style={{
                        background: "var(--surface2)", border: "1px solid var(--border)",
                        borderRadius: 12, padding: 18,
                        transition: "border-color .2s",
                      }}>
                        <div style={{ display: "flex", alignItems: "flex-start", gap: 12, marginBottom: 14 }}>
                          <ConfidenceRing confidence={Math.round(p.confidence * 100)} />
                          <div style={{ flex: 1 }}>
                            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 4, lineHeight: 1.3 }}>{p.pattern_name}</div>
                            <div style={{ fontSize: 11, color: "var(--muted)" }}>
                              Mis à jour : {new Date(p.last_updated).toLocaleDateString("fr-FR")}
                            </div>
                          </div>
                        </div>
                        {/* Barre */}
                        <div style={{ height: 4, background: "var(--border)", borderRadius: 99, overflow: "hidden", marginBottom: 10 }}>
                          <div style={{
                            height: "100%", borderRadius: 99,
                            width: `${p.confidence * 100}%`,
                            background: p.confidence >= 80 ? "var(--cyan)" : p.confidence >= 50 ? "var(--amber)" : "var(--rose)",
                            transition: "width 1.2s cubic-bezier(.4,0,.2,1)",
                          }} />
                        </div>
                        <div style={{ display: "flex", alignItems: "center" }}>
                          <span style={{
                            fontSize: 10, padding: "2px 8px", borderRadius: 99, fontWeight: 500,
                            background: badge.bg, color: badge.color, border: `1px solid ${badge.border}`,
                          }}>{badge.label}</span>
                          <button style={{
                            marginLeft: "auto", fontSize: 12, color: "var(--dim)", cursor: "pointer",
                            padding: 4, borderRadius: 4, background: "none", border: "none",
                          }}>🗑</button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <DecayVisualizer />
              </div>
            )}

            {/* ── PROCÉDURALE ── */}
            {tab === "pr" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {adaptations.map((a, i) => {
                  const icons = ["⚡", "📊", "🔧", "🎯"];
                  const maxCount = Math.max(...adaptations.map((x) => x.activation_count));
                  return (
                    <div key={a.id} style={{
                      background: "var(--surface2)", border: "1px solid var(--border)",
                      borderRadius: 10, padding: "16px 18px",
                      display: "flex", alignItems: "center", gap: 16,
                    }}>
                      <div style={{
                        width: 40, height: 40, borderRadius: 10, flexShrink: 0,
                        background: "rgba(74,222,128,0.1)", border: "1px solid rgba(74,222,128,0.2)",
                        display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20,
                      }}>{icons[i % icons.length]}</div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 3 }}>{a.behavior_rule}</div>
                        <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 8 }}>
                          Activée automatiquement quand le contexte est suffisant
                        </div>
                        <div style={{ height: 3, background: "var(--border)", borderRadius: 99, overflow: "hidden" }}>
                          <div style={{
                            height: "100%", background: "var(--green)", borderRadius: 99,
                            width: `${(a.activation_count / maxCount) * 100}%`,
                          }} />
                        </div>
                      </div>
                      <div style={{ textAlign: "right", flexShrink: 0 }}>
                        <div style={{ fontSize: 28, fontWeight: 700, fontFamily: "JetBrains Mono", color: "var(--green)", lineHeight: 1 }}>
                          {a.activation_count}×
                        </div>
                        <div style={{ fontSize: 10, color: "var(--muted)", marginTop: 2 }}>applications</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
