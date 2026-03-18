import { NextRequest, NextResponse } from "next/server";
import { createClientServer } from "@/lib/supabase/server";
import { CANDIDATE_STATUS } from "@/lib/constants";

type BulkCandidate = {
  full_name: string;
  email: string;
  phone?: string;
  source?: string;
};

export async function POST(request: NextRequest) {
  const supabase = await createClientServer();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("org_id")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.org_id) {
    return NextResponse.json({ error: "No organization found" }, { status: 403 });
  }

  const orgId = profile.org_id;

  let body: {
    jobId?: string;
    candidates?: BulkCandidate[];
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body" },
      { status: 400 },
    );
  }

  const { jobId, candidates } = body;

  if (!jobId || typeof jobId !== "string" || !jobId.trim()) {
    return NextResponse.json(
      { error: "jobId is required" },
      { status: 400 },
    );
  }

  if (!Array.isArray(candidates) || candidates.length === 0) {
    return NextResponse.json(
      { error: "candidates array is required and must not be empty" },
      { status: 400 },
    );
  }

  // Verify job belongs to org
  const { data: job, error: jobError } = await supabase
    .from("jobs")
    .select("id, org_id")
    .eq("id", jobId)
    .eq("org_id", orgId)
    .is("deleted_at", null)
    .maybeSingle();

  if (jobError || !job) {
    return NextResponse.json(
      { error: "Job not found or access denied" },
      { status: 404 },
    );
  }

  const normalized: { job_id: string; org_id: string; full_name: string; email: string; phone: string; source: string; status: string }[] = [];
  for (const c of candidates) {
    const full_name = typeof c.full_name === "string" ? c.full_name.trim() : "";
    const email = typeof c.email === "string" ? c.email.trim().toLowerCase() : "";
    if (!full_name || !email) continue;
    normalized.push({
      job_id: jobId,
      org_id: orgId,
      full_name,
      email,
      phone: (typeof c.phone === "string" ? c.phone.trim() : "") || "",
      source: (typeof c.source === "string" ? c.source.trim() : "") || "Bulk Upload",
      status: CANDIDATE_STATUS.APPLIED,
    });
  }

  if (normalized.length === 0) {
    return NextResponse.json(
      { error: "No valid candidates (name and email required per row)" },
      { status: 400 },
    );
  }

  const { data: inserted, error } = await supabase
    .from("candidates")
    .insert(normalized)
    .select("id");

  if (error) {
    console.error("[Bulk upload] Error:", error);
    return NextResponse.json(
      { error: error.message ?? "Failed to insert candidates" },
      { status: 500 },
    );
  }

  const imported = inserted?.length ?? 0;
  return NextResponse.json({ imported, ids: inserted?.map((r) => r.id) ?? [] });
}
