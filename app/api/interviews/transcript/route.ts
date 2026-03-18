import { NextRequest, NextResponse } from "next/server";
import {
  validateInterviewAccess,
  getServiceRoleClient,
} from "@/lib/security";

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
  const body = (await request.json().catch(() => null)) as TranscriptRequestBody | null;

  if (!body?.interviewId || !Array.isArray(body.transcript)) {
    return NextResponse.json(
      { error: "interviewId and transcript are required" },
      { status: 400 },
    );
  }

  // Validate access - either recruiter or candidate with valid session
  const authResult = await validateInterviewAccess(body.interviewId);

  if (!authResult.valid) {
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status },
    );
  }

  try {
    const supabase = getServiceRoleClient();

    const { error } = await supabase
      .from("interviews")
      .update({ transcript: body.transcript })
      .eq("id", body.interviewId)
      .is("deleted_at", null);

    if (error) {
      console.error("[Transcript] Database error:", error);
      return NextResponse.json(
        { error: "Failed to save transcript" },
        { status: 500 },
      );
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[Transcript] Unexpected error:", err);
    return NextResponse.json(
      { error: "An unexpected error occurred" },
      { status: 500 },
    );
  }
}

