import { NextResponse } from "next/server";
import { createClientServer } from "@/lib/supabase/server";
import { JOB_STATUS, INTERVIEW_STATUS } from "@/lib/constants";

type RecentCandidate = {
  interviewId: string | null;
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
  avgInterviewDuration: string;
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
      .eq("status", JOB_STATUS.LIVE)
      .is("deleted_at", null);

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const { count: totalInterviewsCount } = await supabase
      .from("interviews")
      .select("*", { count: "exact", head: true })
      .eq("org_id", orgId)
      .eq("status", INTERVIEW_STATUS.COMPLETED)
      .is("deleted_at", null)
      .gte("created_at", thirtyDaysAgo.toISOString());

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const { count: lastWeekJobs } = await supabase
      .from("jobs")
      .select("*", { count: "exact", head: true })
      .eq("org_id", orgId)
      .eq("status", JOB_STATUS.LIVE)
      .is("deleted_at", null)
      .gte("created_at", sevenDaysAgo.toISOString());

    const { count: lastWeekInterviews } = await supabase
      .from("interviews")
      .select("*", { count: "exact", head: true })
      .eq("org_id", orgId)
      .eq("status", INTERVIEW_STATUS.COMPLETED)
      .is("deleted_at", null)
      .gte("created_at", sevenDaysAgo.toISOString());

    const { data: completedInterviews } = await supabase
      .from("interviews")
      .select("analysis")
      .eq("org_id", orgId)
      .eq("status", INTERVIEW_STATUS.COMPLETED)
      .is("deleted_at", null)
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
          id,
          analysis,
          status,
          created_at
        )
      `)
      .eq("org_id", orgId)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(5);

    const twoDaysAgo = new Date();
    twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);

    const recentCandidates: RecentCandidate[] = (recentCandidatesData ?? [])
      .map((c: any) => {
        const sortedInterviews = (c.interviews ?? []).sort(
          (a: { created_at?: string }, b: { created_at?: string }) =>
            new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime()
        );
        const latestInterview = sortedInterviews[0];
        const analysis = latestInterview?.analysis as { overallScore?: number } | null;
        const score = analysis?.overallScore ?? 0;
        const isNew = new Date(c.created_at) > twoDaysAgo;

        return {
          interviewId: latestInterview?.id ?? null,
          name: c.full_name,
          position: c.jobs?.title ?? "Unknown",
          score,
          status: latestInterview?.status ?? INTERVIEW_STATUS.PENDING,
          isNew,
        };
      })
      .filter((c) => c.interviewId !== null);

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
      .eq("status", INTERVIEW_STATUS.COMPLETED)
      .is("deleted_at", null)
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

    // Calculate hours saved and average duration from actual interview data
    const { data: interviewDurations } = await supabase
      .from("interviews")
      .select("created_at, ended_at")
      .eq("org_id", orgId)
      .eq("status", INTERVIEW_STATUS.COMPLETED)
      .is("deleted_at", null)
      .not("ended_at", "is", null);

    let hoursSaved = "0h";
    let avgInterviewDuration = "N/A";

    if (interviewDurations && interviewDurations.length > 0) {
      const durations = interviewDurations
        .map((i) => {
          if (!i.created_at || !i.ended_at) return 0;
          const start = new Date(i.created_at).getTime();
          const end = new Date(i.ended_at).getTime();
          return Math.round((end - start) / 60000); // minutes
        })
        .filter((d) => d > 0 && d < 120); // Filter out invalid durations (0 or > 2 hours)

      if (durations.length > 0) {
        // Total minutes saved (sum of all interview durations)
        const totalMinutes = durations.reduce((a, b) => a + b, 0);
        const totalHours = totalMinutes / 60;
        
        // Format hours saved
        if (totalHours >= 1) {
          hoursSaved = `${Math.round(totalHours)}h`;
        } else {
          hoursSaved = `${totalMinutes}m`;
        }

        // Average interview duration
        const avgMinutes = Math.round(totalMinutes / durations.length);
        avgInterviewDuration = `${avgMinutes}m`;
      }
    }

    const stats: DashboardStats = {
      activeJobs: activeJobsCount ?? 0,
      totalInterviews,
      hoursSaved,
      avgInterviewDuration,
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
