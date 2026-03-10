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

  const formData = await request.formData();

  const interviewId = String(formData.get("interviewId") ?? "").trim();
  const recordingFile = formData.get("recording") as File | null;

  if (!interviewId) {
    return NextResponse.json(
      { error: "Missing interviewId." },
      { status: 400 },
    );
  }

  if (!recordingFile) {
    return NextResponse.json(
      { error: "Missing recording file." },
      { status: 400 },
    );
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey, {
    auth: { persistSession: false },
  });

  // Ensure the interview exists before storing media.
  const { data: interview, error: interviewError } = await supabase
    .from("interviews")
    .select("id")
    .eq("id", interviewId)
    .maybeSingle();

  if (interviewError) {
    return NextResponse.json(
      { error: interviewError.message },
      { status: 500 },
    );
  }

  if (!interview) {
    return NextResponse.json(
      { error: "Interview not found." },
      { status: 404 },
    );
  }

  const arrayBuffer = await recordingFile.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const extension = recordingFile.type === "video/mp4" ? "mp4" : "webm";
  const objectPath = `interview-${interviewId}/${Date.now()}.${extension}`;

  const uploadResult = await supabase.storage
    .from("recordings")
    .upload(objectPath, buffer, {
      contentType: recordingFile.type || "video/webm",
      upsert: false,
    });

  if (uploadResult.error) {
    return NextResponse.json(
      { error: `Could not store interview recording. ${uploadResult.error.message}` },
      { status: 500 },
    );
  }

  const { error: updateError } = await supabase
    .from("interviews")
    .update({
      recording_url: objectPath,
    })
    .eq("id", interviewId);

  if (updateError) {
    return NextResponse.json(
      { error: updateError.message },
      { status: 500 },
    );
  }

  const { data: signedUrlData, error: signedUrlError } = await supabase.storage
    .from("recordings")
    .createSignedUrl(objectPath, 60 * 60); // 1 hour

  if (signedUrlError) {
    return NextResponse.json(
      { error: signedUrlError.message },
      { status: 500 },
    );
  }

  return NextResponse.json({
    url: signedUrlData?.signedUrl ?? null,
    path: objectPath,
  });
}

