import { NextResponse } from "next/server";
import { createClientServer } from "@/lib/supabase/server";

type RecentCandidate = {
  id: string;
  name: string;
  position: string;
  score: number;
  status: string;
  isNew: boolean;
};

type TopPerformer = {
  name: string;
  role: string;
  score: number;
};

type DashboardStats = {
  activeJobs: number;
  totalInterviews: number;
  hoursSaved: string;
  candidateQuality: number;
  recentCandidates: RecentCandidate[];
  topPerformers: TopPerformer[];
  weeklyChange: {
    jobs: number;
    interviews: number;
  };
};

export async function GET() {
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

  try {
    const { count: activeJobsCount } = await supabase
      .from("jobs")
      .select("*", { count: "exact", head: true })
      .eq("org_id", orgId)
      .eq("status", "ACTIVE");

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const { count: totalInterviewsCount } = await supabase
      .from("interviews")
      .select("*", { count: "exact", head: true })
      .eq("org_id", orgId)
      .eq("status", "COMPLETED")
      .gte("created_at", thirtyDaysAgo.toISOString());

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const { count: lastWeekJobs } = await supabase
      .from("jobs")
      .select("*", { count: "exact", head: true })
      .eq("org_id", orgId)
      .eq("status", "ACTIVE")
      .gte("created_at", sevenDaysAgo.toISOString());

    const { count: lastWeekInterviews } = await supabase
      .from("interviews")
      .select("*", { count: "exact", head: true })
      .eq("org_id", orgId)
      .eq("status", "COMPLETED")
      .gte("created_at", sevenDaysAgo.toISOString());

    const { data: completedInterviews } = await supabase
      .from("interviews")
      .select("analysis")
      .eq("org_id", orgId)
      .eq("status", "COMPLETED")
      .not("analysis", "is", null);

    let avgScore = 0;
    if (completedInterviews && completedInterviews.length > 0) {
      const scores = completedInterviews
        .map((i) => {
          const analysis = i.analysis as { overallScore?: number } | null;
          return analysis?.overallScore ?? 0;
        })
        .filter((s) => s > 0);

      if (scores.length > 0) {
        avgScore = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
      }
    }

    const { data: recentCandidatesData } = await supabase
      .from("candidates")
      .select(`
        id,
        full_name,
        created_at,
        job_id,
        jobs!inner (title),
        interviews (
          analysis,
          status,
          created_at
        )
      `)
      .eq("org_id", orgId)
      .order("created_at", { ascending: false })
      .limit(5);

    const twoDaysAgo = new Date();
    twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);

    const recentCandidates: RecentCandidate[] = (recentCandidatesData ?? []).map((c: any) => {
      const latestInterview = c.interviews?.[0];
      const analysis = latestInterview?.analysis as { overallScore?: number } | null;
      const score = analysis?.overallScore ?? 0;
      const isNew = new Date(c.created_at) > twoDaysAgo;

      return {
        id: c.id,
        name: c.full_name,
        position: c.jobs?.title ?? "Unknown",
        score,
        status: latestInterview?.status ?? "PENDING",
        isNew,
      };
    });

    const { data: topPerformersData } = await supabase
      .from("interviews")
      .select(`
        analysis,
        candidates!inner (
          full_name,
          jobs!inner (title)
        )
      `)
      .eq("org_id", orgId)
      .eq("status", "COMPLETED")
      .not("analysis", "is", null)
      .order("created_at", { ascending: false })
      .limit(50);

    const performersWithScores = (topPerformersData ?? [])
      .map((i: any) => {
        const analysis = i.analysis as { overallScore?: number } | null;
        return {
          name: i.candidates?.full_name ?? "Unknown",
          role: i.candidates?.jobs?.title ?? "Unknown",
          score: analysis?.overallScore ?? 0,
        };
      })
      .filter((p) => p.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);

    const topPerformers: TopPerformer[] = performersWithScores;

    const totalInterviews = totalInterviewsCount ?? 0;
    const hoursSavedNum = Math.round(totalInterviews * 0.75);
    const hoursSaved = `${hoursSavedNum}h`;

    const stats: DashboardStats = {
      activeJobs: activeJobsCount ?? 0,
      totalInterviews,
      hoursSaved,
      candidateQuality: avgScore,
      recentCandidates,
      topPerformers,
      weeklyChange: {
        jobs: lastWeekJobs ?? 0,
        interviews: lastWeekInterviews ?? 0,
      },
    };

    return NextResponse.json(stats);
  } catch (error) {
    console.error("[Dashboard Stats] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch dashboard stats" },
      { status: 500 },
    );
  }
}
