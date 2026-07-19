import { NextRequest, NextResponse } from "next/server";

const PATTERNS = [
  { id:"pat-001", user_id:"user-001", pattern_name:"Paie retard le 15", confidence:85, last_updated: Date.now()-1000*60*60*24 },
  { id:"pat-002", user_id:"user-001", pattern_name:"Budget alimentation ~320 €/mois", confidence:80, last_updated: Date.now()-1000*60*60*24*3 },
  { id:"pat-003", user_id:"user-001", pattern_name:"Intéressé par les ETF", confidence:60, last_updated: Date.now()-1000*60*60*24*5 },
  { id:"pat-004", user_id:"user-001", pattern_name:"Propriétaire (hypothèse)", confidence:30, last_updated: Date.now()-1000*60*60*24*9 },
];

export async function GET(_: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  await new Promise((r) => setTimeout(r, 300));
  const data = PATTERNS.filter((p) => p.user_id === userId)
    .sort((a, b) => b.confidence - a.confidence);
  return NextResponse.json(data);
}