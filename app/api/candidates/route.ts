import { NextRequest, NextResponse } from "next/server";
import { createClientServer } from "@/lib/supabase/server";
import { CANDIDATE_STATUS, INTERVIEW_STATUS } from "@/lib/constants";

type CandidateFilters = {
  jobId?: string;
  status?: string;
  verdict?: string;
  search?: string;
  sortBy?: "score" | "date";
  sortDir?: "asc" | "desc";
};

function formatEvaluatedAt(referenceDate: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - referenceDate.getTime();
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays > 0) return `${diffDays} day${diffDays > 1 ? "s" : ""} ago`;
  if (diffHours > 0) return `${diffHours} hour${diffHours > 1 ? "s" : ""} ago`;
  return "Just now";
}

export async function GET(request: NextRequest) {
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

  const searchParams = request.nextUrl.searchParams;
  const filters: CandidateFilters = {
    jobId: searchParams.get("jobId") ?? undefined,
    status: searchParams.get("status") ?? undefined,
    verdict: searchParams.get("verdict") ?? undefined,
    search: searchParams.get("search") ?? undefined,
    sortBy: (searchParams.get("sortBy") as "score" | "date") ?? "date",
    sortDir: (searchParams.get("sortDir") as "asc" | "desc") ?? "desc",
  };

  try {
    let query = supabase
      .from("candidates")
      .select(`
        id,
        full_name,
        email,
        phone,
        status,
        sentiment,
        source,
        created_at,
        job_id,
        latest_verdict,
        latest_overall_score,
        jobs!inner (
          id,
          title
        ),
        interviews (
          id,
          status,
          analysis,
          created_at,
          ended_at,
          recording_url
        )
      `)
      .eq("org_id", orgId)
      .is("deleted_at", null);

    if (filters.jobId && filters.jobId !== "all") {
      query = query.eq("job_id", filters.jobId);
    }

    if (filters.status && filters.status !== "all") {
      query = query.eq("status", filters.status);
    }

    if (filters.verdict && filters.verdict !== "all") {
      if (filters.verdict === "Awaiting") {
        query = query.is("latest_verdict", null);
      } else {
        query = query.eq("latest_verdict", filters.verdict);
      }
    }

    if (filters.search) {
      const searchTerm = `%${filters.search}%`;
      query = query.or(`full_name.ilike.${searchTerm},email.ilike.${searchTerm}`);
    }

    const ascending = filters.sortDir === "asc";
    if (filters.sortBy === "score") {
      query = query
        .order("latest_overall_score", { ascending, nullsFirst: false })
        .order("created_at", { ascending: false });
    } else {
      query = query.order("created_at", { ascending });
    }

    const { data: candidatesData, error } = await query;

    if (error) {
      console.error("[Candidates API] Error:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const candidates = (candidatesData ?? []).map((c: any) => {
      const latestInterview = (c.interviews && Array.isArray(c.interviews))
        ? [...c.interviews].sort(
            (a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
          )[0]
        : null;

      const status = mapCandidateStatus(c.status);
      const score = c.latest_overall_score ?? null;
      const verdict = c.latest_verdict ?? null;

      let interviewDuration: string | null = null;
      if (latestInterview?.created_at && latestInterview?.ended_at) {
        const start = new Date(latestInterview.created_at);
        const end = new Date(latestInterview.ended_at);
        const diffMins = Math.round((end.getTime() - start.getTime()) / 60000);
        interviewDuration = `${diffMins} min`;
      }

      const evaluatedAtReference = latestInterview?.created_at
        ? new Date(latestInterview.created_at)
        : new Date(c.created_at);
      const evaluatedAt = formatEvaluatedAt(evaluatedAtReference);

      return {
        id: c.id,
        jobId: c.job_id,
        name: c.full_name,
        email: c.email,
        phone: c.phone ?? null,
        role: c.jobs?.title ?? "Unknown",
        source: c.source ?? "Manual",
        sentiment: c.sentiment ?? "Confident",
        completionRate: latestInterview?.status === INTERVIEW_STATUS.COMPLETED ? 100 : 0,
        evaluatedAt,
        score,
        verdict,
        status,
        interviewDuration,
        interviewId: latestInterview?.id ?? null,
        hasRecording: Boolean(latestInterview?.recording_url),
      };
    });

    return NextResponse.json({ candidates });
  } catch (error) {
    console.error("[Candidates API] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch candidates" },
      { status: 500 },
    );
  }
}

function mapCandidateStatus(dbStatus: string): string {
  const pipeline: string[] = [
    CANDIDATE_STATUS.APPLIED,
    CANDIDATE_STATUS.INVITED,
    CANDIDATE_STATUS.IN_PROGRESS,
    CANDIDATE_STATUS.COMPLETED,
    CANDIDATE_STATUS.REJECTED,
  ];
  if (pipeline.includes(dbStatus)) return dbStatus;
  if (dbStatus === "Screening") return CANDIDATE_STATUS.APPLIED;
  if (dbStatus === "Shortlisted" || dbStatus === "Hired") return CANDIDATE_STATUS.COMPLETED;
  if (dbStatus === "PENDING" || dbStatus === "IN_PROGRESS") return CANDIDATE_STATUS.APPLIED;
  if (dbStatus === "COMPLETED") return CANDIDATE_STATUS.COMPLETED;
  if (dbStatus === "FAILED") return CANDIDATE_STATUS.REJECTED;
  return CANDIDATE_STATUS.APPLIED;
}

export async function PATCH(request: NextRequest) {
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

  const body = (await request.json().catch(() => ({}))) as {
    candidateIds?: string[];
    status?: string;
  };

  if (!body.candidateIds || !Array.isArray(body.candidateIds) || body.candidateIds.length === 0) {
    return NextResponse.json({ error: "candidateIds are required" }, { status: 400 });
  }

  if (!body.status) {
    return NextResponse.json({ error: "status is required" }, { status: 400 });
  }

  const dbStatus = mapStatusToDb(body.status);

  try {
    const { error } = await supabase
      .from("candidates")
      .update({ status: dbStatus })
      .eq("org_id", profile.org_id)
      .in("id", body.candidateIds)
      .is("deleted_at", null);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, updated: body.candidateIds.length });
  } catch (error) {
    console.error("[Candidates PATCH] Error:", error);
    return NextResponse.json(
      { error: "Failed to update candidates" },
      { status: 500 },
    );
  }
}

function mapStatusToDb(uiStatus: string): string {
  const allowed = [
    CANDIDATE_STATUS.APPLIED,
    CANDIDATE_STATUS.INVITED,
    CANDIDATE_STATUS.IN_PROGRESS,
    CANDIDATE_STATUS.COMPLETED,
    CANDIDATE_STATUS.REJECTED,
  ];
  return allowed.includes(uiStatus) ? uiStatus : CANDIDATE_STATUS.APPLIED;
}

export async function DELETE(request: NextRequest) {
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

  const body = (await request.json().catch(() => ({}))) as {
    candidateIds?: string[];
  };

  if (!body.candidateIds || !Array.isArray(body.candidateIds) || body.candidateIds.length === 0) {
    return NextResponse.json({ error: "candidateIds are required" }, { status: 400 });
  }

  try {
    const { data: interviews } = await supabase
      .from("interviews")
      .select("recording_url")
      .in("candidate_id", body.candidateIds)
      .is("deleted_at", null);

    const recordingPaths = (interviews ?? [])
      .map((i) => i.recording_url)
      .filter((url): url is string => Boolean(url));

    if (recordingPaths.length > 0) {
      const { error: storageError } = await supabase.storage
        .from("recordings")
        .remove(recordingPaths);

      if (storageError) {
        console.error("[Candidates DELETE] Storage cleanup error:", storageError);
      }

      await supabase
        .from("interviews")
        .update({ recording_url: null })
        .in("candidate_id", body.candidateIds)
        .is("deleted_at", null);
    }

    const now = new Date().toISOString();

    // Cascading soft-delete: soft-delete all interviews for these candidates
    await supabase
      .from("interviews")
      .update({ deleted_at: now })
      .in("candidate_id", body.candidateIds)
      .is("deleted_at", null);

    const { error } = await supabase
      .from("candidates")
      .update({ deleted_at: now })
      .eq("org_id", profile.org_id)
      .in("id", body.candidateIds)
      .is("deleted_at", null);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, deleted: body.candidateIds.length });
  } catch (error) {
    console.error("[Candidates DELETE] Error:", error);
    return NextResponse.json(
      { error: "Failed to delete candidates" },
      { status: 500 },
    );
  }
}
