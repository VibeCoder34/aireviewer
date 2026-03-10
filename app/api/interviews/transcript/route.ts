import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

type TranscriptEntry = {
  role: "assistant" | "candidate";
  text: string;
  timestamp: string;
};

type TranscriptRequestBody = {
  interviewId: string;
  transcript: TranscriptEntry[];
};

export async function POST(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseServiceKey) {
    return NextResponse.json(
      { error: "Supabase server configuration is missing" },
      { status: 500 },
    );
  }

  const body = (await request.json().catch(() => null)) as TranscriptRequestBody | null;

  if (!body?.interviewId || !Array.isArray(body.transcript)) {
    return NextResponse.json(
      { error: "interviewId and transcript are required" },
      { status: 400 },
    );
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey, {
    auth: { persistSession: false },
  });

  const { error } = await supabase
    .from("interviews")
    .update({ transcript: body.transcript })
    .eq("id", body.interviewId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}

