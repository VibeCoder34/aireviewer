import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import * as pdfParseModule from "pdf-parse";
import {
  generateSessionToken,
  setSessionTokenCookie,
  checkRateLimit,
  getClientIP,
} from "@/lib/security";

export async function POST(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseServiceKey) {
    return NextResponse.json(
      { error: "Server configuration error" },
      { status: 500 },
    );
  }

  // Rate limiting: 5 onboarding attempts per hour per IP
  const clientIP = getClientIP(request);
  const rateLimitKey = `onboard:${clientIP}`;
  const rateLimitResult = checkRateLimit(rateLimitKey, 5, 60 * 60 * 1000); // 1 hour

  if (!rateLimitResult.allowed) {
    return NextResponse.json(
      { error: rateLimitResult.error },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimitResult.retryAfter) },
      },
    );
  }

  const formData = await request.formData();

  const magicToken = String(formData.get("magicToken") ?? "").trim();
  const fullName = String(formData.get("fullName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const resumeFile = formData.get("resume") as File | null;

  if (!magicToken) {
    return NextResponse.json(
      { error: "Missing magic link token." },
      { status: 400 },
    );
  }

  if (!fullName || !email) {
    return NextResponse.json(
      { error: "Full name and email are required." },
      { status: 400 },
    );
  }

  if (!resumeFile) {
    return NextResponse.json(
      { error: "Please upload your CV as a PDF." },
      { status: 400 },
    );
  }

  if (resumeFile.type !== "application/pdf") {
    return NextResponse.json(
      { error: "Only PDF resumes are supported." },
      { status: 400 },
    );
  }

  const maxBytes = 10 * 1024 * 1024;
  if (resumeFile.size > maxBytes) {
    return NextResponse.json(
      { error: "Your CV is larger than 10MB. Please upload a smaller file." },
      { status: 400 },
    );
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey, {
    auth: { persistSession: false },
  });

  // 1) Resolve the job by magic link token and ensure it is ACTIVE.
  const { data: job, error: jobError } = await supabase
    .from("jobs")
    .select("id, org_id, status")
    .eq("magic_link_token", magicToken)
    .is("deleted_at", null)
    .maybeSingle();

  if (jobError) {
    return NextResponse.json({ error: jobError.message }, { status: 500 });
  }

  if (!job) {
    return NextResponse.json(
      { error: "This interview is not currently available." },
      { status: 404 },
    );
  }

  // Check if job status is active (using 'Live' as the canonical value)
  const isActive = job.status === "Live";

  if (!isActive) {
    return NextResponse.json(
      { error: "This interview is not currently available." },
      { status: 404 },
    );
  }

  // 2) Read the PDF into a Buffer and parse its text.
  const arrayBuffer = await resumeFile.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  let resumeText = "";
  try {
    const pdfFn =
      // Farklı paket tiplerine karşı korumalı seçim
      (pdfParseModule as any).default ??
      (pdfParseModule as any).pdf ??
      (pdfParseModule as any);

    const parsed = await pdfFn(buffer);
    resumeText = parsed.text ?? "";
  } catch {
    // Parsing failures should not completely block the interview – continue with empty text.
    resumeText = "";
  }

  // 3) Upload the PDF to the "resumes" bucket.
  const resumePath = `job-${job.id}/candidate-${crypto.randomUUID()}.pdf`;

  const uploadResult = await supabase.storage
    .from("resumes")
    .upload(resumePath, buffer, {
      contentType: "application/pdf",
      upsert: false,
    });

  if (uploadResult.error) {
    return NextResponse.json(
      { error: `Could not store your CV. ${uploadResult.error.message}` },
      { status: 500 },
    );
  }

  // 4) Upsert candidate and create/resume interview.
  const {
    data: existingCandidate,
    error: existingCandidateError,
  } = await supabase
    .from("candidates")
    .select("id, org_id, status")
    .eq("job_id", job.id)
    .is("deleted_at", null)
    .ilike("email", email)
    .maybeSingle();

  if (existingCandidateError) {
    return NextResponse.json(
      { error: existingCandidateError.message },
      { status: 500 },
    );
  }

  let candidateId: string;
  let candidateOrgId: string | null = null;

  if (existingCandidate) {
    // Refresh resume metadata for returning candidates.
    const { data: updatedCandidate, error: updateError } = await supabase
      .from("candidates")
      .update({
        full_name: fullName,
        resume_url: resumePath,
        resume_text: resumeText,
      })
      .eq("id", existingCandidate.id)
      .select("id, org_id")
      .maybeSingle();

    if (updateError || !updatedCandidate) {
      return NextResponse.json(
        { error: updateError?.message ?? "Could not update existing candidate." },
        { status: 500 },
      );
    }

    candidateId = updatedCandidate.id;
    candidateOrgId = updatedCandidate.org_id ?? job.org_id ?? null;
  } else {
    const { data: newCandidate, error: candidateError } = await supabase
      .from("candidates")
      .insert({
        job_id: job.id,
        org_id: job.org_id ?? null,
        full_name: fullName,
        email,
        resume_url: resumePath,
        resume_text: resumeText,
      })
      .select("id, org_id")
      .maybeSingle();

    if (candidateError || !newCandidate) {
      return NextResponse.json(
        { error: candidateError?.message ?? "Could not create candidate record." },
        { status: 500 },
      );
    }

    candidateId = newCandidate.id;
    candidateOrgId = newCandidate.org_id ?? job.org_id ?? null;
  }

  // Check if candidate already has an interview
  const {
    data: existingInterview,
    error: existingInterviewError,
  } = await supabase
    .from("interviews")
    .select("id, status, created_at")
    .eq("candidate_id", candidateId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existingInterviewError) {
    return NextResponse.json(
      { error: existingInterviewError.message },
      { status: 500 },
    );
  }

  let interviewId: string;

  // If candidate already completed an interview, don't allow another one
  if (existingInterview && existingInterview.status === "COMPLETED") {
    return NextResponse.json(
      { error: "You have already completed this interview. Each candidate can only take the interview once." },
      { status: 403 },
    );
  }

  // If candidate has an interview in progress, check if it's stale (older than 1 hour)
  if (existingInterview && existingInterview.status === "IN_PROGRESS") {
    const createdAt = new Date(existingInterview.created_at);
    const now = new Date();
    const hoursSinceCreation = (now.getTime() - createdAt.getTime()) / (1000 * 60 * 60);
    
    // If interview is older than 1 hour, auto-complete it as stale
    if (hoursSinceCreation > 1) {
      await supabase
        .from("interviews")
        .update({
          status: "COMPLETED",
          ended_at: new Date().toISOString(),
        })
        .eq("id", existingInterview.id);
      
      // Now treat it as completed - don't allow another interview
      return NextResponse.json(
        { error: "Your previous interview session has expired. Each candidate can only take the interview once." },
        { status: 403 },
      );
    }
    
    // Interview is recent and in progress - issue session token and let them continue
    const sessionToken = generateSessionToken({
      interviewId: existingInterview.id,
      candidateId,
      exp: Date.now() + 2 * 60 * 60 * 1000, // 2 hours
    });

    await setSessionTokenCookie(sessionToken);

    return NextResponse.json({
      interviewId: existingInterview.id,
      candidateId,
      resumed: true,
    });
  }

  // If there's a PENDING interview, resume it
  if (existingInterview && existingInterview.status === "PENDING") {
    const { data: resumed, error: resumeError } = await supabase
      .from("interviews")
      .update({
        status: "IN_PROGRESS",
        ended_at: null,
      })
      .eq("id", existingInterview.id)
      .select("id")
      .maybeSingle();

    if (resumeError || !resumed) {
      return NextResponse.json(
        { error: resumeError?.message ?? "Could not resume existing interview." },
        { status: 500 },
      );
    }

    interviewId = resumed.id;
  } else {
    // No existing interview - create a new one
    const { data: interview, error: interviewError } = await supabase
      .from("interviews")
      .insert({
        candidate_id: candidateId,
        org_id: candidateOrgId,
        status: "IN_PROGRESS",
      })
      .select("id")
      .maybeSingle();

    if (interviewError || !interview) {
      return NextResponse.json(
        { error: interviewError?.message ?? "Could not create interview session." },
        { status: 500 },
      );
    }

    interviewId = interview.id;
  }

  // Generate and set session token for the candidate
  const sessionToken = generateSessionToken({
    interviewId,
    candidateId,
    exp: Date.now() + 2 * 60 * 60 * 1000, // 2 hours
  });

  await setSessionTokenCookie(sessionToken);

  return NextResponse.json({
    interviewId,
    candidateId,
  });
}

