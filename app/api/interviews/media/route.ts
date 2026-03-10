import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

type MediaRequestBody = {
  interviewId?: string;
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

  const body = (await request.json().catch(() => ({}))) as MediaRequestBody;
  const interviewId = (body.interviewId ?? "").trim();

  if (!interviewId) {
    return NextResponse.json(
      { error: "Missing interviewId." },
      { status: 400 },
    );
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey, {
    auth: { persistSession: false },
  });

  const { data, error } = await supabase
    .from("interviews")
    .select(
      `
      id,
      recording_url,
      candidates!inner (
        id,
        resume_url
      )
    `,
    )
    .eq("id", interviewId)
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 },
    );
  }

  if (!data) {
    return NextResponse.json(
      { error: "Interview not found." },
      { status: 404 },
    );
  }

  const recordingPath = (data as any).recording_url as string | null;
  const candidate = (data as any).candidates as { resume_url: string | null } | null;
  const resumePath = candidate?.resume_url ?? null;

  let recordingUrl: string | null = null;
  let resumeUrl: string | null = null;

  if (recordingPath) {
    const { data: signedRecording, error: signedRecordingError } = await supabase.storage
      .from("recordings")
      .createSignedUrl(recordingPath, 60 * 60);

    if (!signedRecordingError) {
      recordingUrl = signedRecording?.signedUrl ?? null;
    }
  }

  if (resumePath) {
    const { data: signedResume, error: signedResumeError } = await supabase.storage
      .from("resumes")
      .createSignedUrl(resumePath, 60 * 60);

    if (!signedResumeError) {
      resumeUrl = signedResume?.signedUrl ?? null;
    }
  }

  return NextResponse.json({
    recordingUrl,
    resumeUrl,
  });
}

