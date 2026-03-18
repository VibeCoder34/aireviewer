import { NextRequest, NextResponse } from "next/server";
import {
  validateInterviewAccess,
  getServiceRoleClient,
} from "@/lib/security";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { interviewId?: string };
  const interviewId = body.interviewId?.trim();

  if (!interviewId) {
    return NextResponse.json(
      { error: "interviewId is required" },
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

  const supabase = getServiceRoleClient();

  const { data, error } = await supabase
    .from("interviews")
    .select(
      `
      id,
      transcript,
      analysis,
      recording_url,
      created_at,
      ended_at,
      candidate_id,
      candidates!inner (
        full_name,
        email,
        job_id,
        jobs!inner (
          title
        )
      )
    `,
    )
    .eq("id", interviewId)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!data) {
    return NextResponse.json({ error: "Interview not found" }, { status: 404 });
  }

  const candidate = (data as any).candidates;
  const job = candidate?.jobs;

  const startTime = data.created_at ? new Date(data.created_at) : null;
  const endTime = data.ended_at ? new Date(data.ended_at) : null;

  let duration = "Unknown";
  if (startTime && endTime) {
    const diffMs = endTime.getTime() - startTime.getTime();
    const diffMins = Math.round(diffMs / 60000);
    duration = `${diffMins} min`;
  }

  const interviewDate = startTime
    ? startTime.toLocaleDateString("en-US", {
        month: "short",
        day: "2-digit",
        year: "numeric",
      })
    : "Unknown";

  let recordingUrl: string | null = null;
  if (data.recording_url) {
    const { data: signedData } = await supabase.storage
      .from("recordings")
      .createSignedUrl(data.recording_url, 60 * 60);
    recordingUrl = signedData?.signedUrl ?? null;
  }

  return NextResponse.json({
    analysis: data.analysis ?? null,
    transcript: data.transcript ?? null,
    candidate: {
      name: candidate?.full_name ?? "Unknown",
      email: candidate?.email ?? "",
    },
    job: {
      title: job?.title ?? "Unknown Position",
    },
    interviewDate,
    duration,
    recordingUrl,
  });
}
