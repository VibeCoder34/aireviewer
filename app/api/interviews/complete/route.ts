import { NextRequest, NextResponse } from "next/server";
import {
  validateInterviewAccess,
  getServiceRoleClient,
  clearSessionTokenCookie,
} from "@/lib/security";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { interviewId?: string };
  const interviewId = (body.interviewId ?? "").trim();

  if (!interviewId) {
    return NextResponse.json(
      { error: "Missing interviewId" },
      { status: 400 },
    );
  }

  // Validate access - either recruiter or candidate with valid session
  const authResult = await validateInterviewAccess(interviewId);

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
      .update({
        status: "COMPLETED",
        ended_at: new Date().toISOString(),
      })
      .eq("id", interviewId)
      .is("deleted_at", null);

    if (error) {
      console.error("[Complete] Database error:", error);
      return NextResponse.json(
        { error: "Failed to complete interview" },
        { status: 500 },
      );
    }

    // Clear the session token cookie for candidates
    if (authResult.type === "candidate") {
      await clearSessionTokenCookie();
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[Complete] Unexpected error:", err);
    return NextResponse.json(
      { error: "An unexpected error occurred" },
      { status: 500 },
    );
  }
}

