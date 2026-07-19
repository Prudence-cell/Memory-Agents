import { NextRequest, NextResponse } from "next/server";

const EPISODES = [
  { id:"ep-001", user_id:"user-001", session_id:"mock-session-001", timestamp: Date.now()-1000*60*60*24*9, message:"Comment gérer ma trésorerie ?", response:"Pouvez-vous me donner plus d'infos sur vos revenus ?" },
  { id:"ep-002", user_id:"user-001", session_id:"mock-session-001", timestamp: Date.now()-1000*60*60*24*9+60000, message:"Ma paie arrive le 15, environ 2200 €.", response:"Noté ! Je vais adapter mes conseils." },
  { id:"ep-003", user_id:"user-001", session_id:"mock-session-002", timestamp: Date.now()-1000*60*60*24*5, message:"Mes factures arrivent toutes le même jour.", response:"Je comprends. Charges concentrées en début de mois." },
  { id:"ep-004", user_id:"user-001", session_id:"mock-session-003", timestamp: Date.now()-1000*60*60*24*3, message:"Est-ce que je devrais investir en ETF ?", response:"Votre profil correspond à un horizon ETF world." },
  { id:"ep-005", user_id:"user-001", session_id:"mock-session-005", timestamp: Date.now()-1000*60*30, message:"Comment gérer ma trésorerie ce mois-ci ?", response:"Je me souviens que votre paie arrive le 15. Voici mes recommandations directes…" },
];

export async function GET(_: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  await new Promise((r) => setTimeout(r, 300));
  const data = EPISODES.filter((e) => e.user_id === userId)
    .sort((a, b) => b.timestamp - a.timestamp);
  return NextResponse.json(data);
}
