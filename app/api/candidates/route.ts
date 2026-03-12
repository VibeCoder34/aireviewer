import { NextRequest, NextResponse } from "next/server";
import { createClientServer } from "@/lib/supabase/server";

type CandidateFilters = {
  jobId?: string;
  status?: string;
  verdict?: string;
  search?: string;
  sortBy?: "score" | "date";
  sortDir?: "asc" | "desc";
};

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
        status,
        sentiment,
        source,
        created_at,
        job_id,
        jobs!inner (
          id,
          title
        ),
        interviews (
          id,
          status,
          analysis,
          created_at,
          ended_at
        )
      `)
      .eq("org_id", orgId);

    if (filters.jobId && filters.jobId !== "all") {
      query = query.eq("job_id", filters.jobId);
    }

    // Note: status filtering is done after mapping to UI format (post-processing)
    // because DB stores enum values (PENDING, COMPLETED, etc.) but UI uses 
    // human-readable values (Screening, Shortlisted, etc.)

    if (filters.search) {
      const searchTerm = `%${filters.search}%`;
      query = query.or(`full_name.ilike.${searchTerm},email.ilike.${searchTerm}`);
    }

    query = query.order("created_at", { ascending: filters.sortDir === "asc" });

    const { data: candidatesData, error } = await query;

    if (error) {
      console.error("[Candidates API] Error:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const candidates = (candidatesData ?? []).map((c: any) => {
      const latestInterview = c.interviews?.sort(
        (a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      )[0];

      const analysis = latestInterview?.analysis as {
        overallScore?: number;
        verdict?: string;
      } | null;

      const score = analysis?.overallScore ?? 0;
      const verdict = analysis?.verdict ?? "Not Evaluated";

      let interviewDuration = "N/A";
      if (latestInterview?.created_at && latestInterview?.ended_at) {
        const start = new Date(latestInterview.created_at);
        const end = new Date(latestInterview.ended_at);
        const diffMins = Math.round((end.getTime() - start.getTime()) / 60000);
        interviewDuration = `${diffMins} min`;
      }

      const now = new Date();
      const createdAt = new Date(c.created_at);
      const diffMs = now.getTime() - createdAt.getTime();
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
      const diffDays = Math.floor(diffHours / 24);

      let evaluatedAt = "Just now";
      if (diffDays > 0) {
        evaluatedAt = `${diffDays} day${diffDays > 1 ? "s" : ""} ago`;
      } else if (diffHours > 0) {
        evaluatedAt = `${diffHours} hour${diffHours > 1 ? "s" : ""} ago`;
      }

      return {
        id: c.id,
        jobId: c.job_id,
        name: c.full_name,
        email: c.email,
        role: c.jobs?.title ?? "Unknown",
        source: c.source ?? "Magic Link",
        sentiment: c.sentiment ?? "Confident",
        completionRate: latestInterview?.status === "COMPLETED" ? 100 : 0,
        evaluatedAt,
        score,
        verdict,
        status: mapCandidateStatus(c.status),
        skills: [],
        interviewDuration,
        interviewId: latestInterview?.id ?? null,
      };
    });

    let filteredCandidates = candidates;

    // Filter by status (using mapped UI values)
    if (filters.status && filters.status !== "all") {
      filteredCandidates = filteredCandidates.filter((c: any) => c.status === filters.status);
    }

    // Filter by verdict (computed from analysis)
    if (filters.verdict && filters.verdict !== "all") {
      filteredCandidates = filteredCandidates.filter((c: any) => c.verdict === filters.verdict);
    }

    return NextResponse.json({ candidates: sortCandidates(filteredCandidates, filters) });
  } catch (error) {
    console.error("[Candidates API] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch candidates" },
      { status: 500 },
    );
  }
}

function mapCandidateStatus(dbStatus: string): string {
  switch (dbStatus) {
    case "PENDING":
      return "Screening";
    case "IN_PROGRESS":
      return "Screening";
    case "COMPLETED":
      return "Screening";
    case "FAILED":
      return "Rejected";
    default:
      return "Screening";
  }
}

function sortCandidates(candidates: any[], filters: CandidateFilters) {
  if (filters.sortBy === "score") {
    return candidates.sort((a, b) => {
      const diff = a.score - b.score;
      return filters.sortDir === "asc" ? diff : -diff;
    });
  }
  return candidates;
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
      .in("id", body.candidateIds);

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
  switch (uiStatus) {
    case "Shortlisted":
      return "COMPLETED";
    case "Rejected":
      return "FAILED";
    case "Hired":
      return "COMPLETED";
    case "Screening":
    default:
      return "PENDING";
  }
}
