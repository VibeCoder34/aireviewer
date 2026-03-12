import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseServiceKey) {
    return NextResponse.json(
      { error: "Supabase server configuration is missing" },
      { status: 500 },
    );
  }

  const body = (await request.json().catch(() => ({}))) as { interviewId?: string };
  const interviewId = body.interviewId?.trim();

  if (!interviewId) {
    return NextResponse.json({ error: "interviewId is required" }, { status: 400 });
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey, {
    auth: { persistSession: false },
  });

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
    recordingUrl: data.recording_url ?? null,
  });
}
