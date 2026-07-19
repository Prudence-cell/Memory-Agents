import { NextRequest, NextResponse } from "next/server";

const ADAPTATIONS = [
  { id:"adp-001", user_id:"user-001", behavior_rule:"Réponses directes sans poser de questions", activation_count:9 },
  { id:"adp-002", user_id:"user-001", behavior_rule:"Inclure estimations chiffrées dans chaque réponse financière", activation_count:5 },
];

export async function GET(_: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  await new Promise((r) => setTimeout(r, 300));
  const data = ADAPTATIONS.filter((a) => a.user_id === userId)
    .sort((a, b) => b.activation_count - a.activation_count);
  return NextResponse.json(data);
}
