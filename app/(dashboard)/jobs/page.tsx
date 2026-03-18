import { createClientServer } from "@/lib/supabase/server";
import { JobsClient } from "./JobsClient";
import { INTERVIEW_STATUS } from "@/lib/constants";

type JobsPageJob = {
  id: string;
  title: string;
  description: string;
  department: string;
  status: "Live" | "Draft" | "Archived";
  seniorityFocus: "Foundational" | "Professional" | "Architectural" | "Strategic";
  persona: "Professional" | "Stress-Tester" | "Friendly";
  skills: string[];
  mustAskQuestions: string[];
  metrics: {
    views: number;
    started: number;
    completed: number;
  };
  magic_link_token: string | null;
};

async function fetchJobsForOrg(): Promise<JobsPageJob[]> {
  const supabase = await createClientServer();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return [];
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("org_id")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.org_id) {
    return [];
  }

  const { data: jobsData, error: jobsError } = await supabase
    .from("jobs")
    .select("id, title, description, department, status, magic_link_token, seniority_focus, persona, skills, must_ask_questions")
    .eq("org_id", profile.org_id)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (jobsError || !jobsData) {
    return [];
  }

  const jobIds = jobsData.map((job: any) => job.id);

  if (jobIds.length === 0) {
    return jobsData.map((row: any) => ({
      id: row.id,
      title: row.title,
      description: row.description ?? "",
      department: row.department ?? "General",
      status: row.status,
      seniorityFocus: row.seniority_focus ?? "Professional",
      persona: row.persona ?? "Professional",
      skills: row.skills ?? [],
      mustAskQuestions: row.must_ask_questions ?? [],
      metrics: { views: 0, started: 0, completed: 0 },
      magic_link_token: row.magic_link_token ?? null,
    }));
  }

  const { data: candidatesData } = await supabase
    .from("candidates")
    .select("id, job_id")
    .in("job_id", jobIds)
    .is("deleted_at", null);

  const metricsMap: Record<string, { views: number; started: number; completed: number }> = {};
  
  for (const jobId of jobIds) {
    metricsMap[jobId] = { views: 0, started: 0, completed: 0 };
  }

  if (!candidatesData || candidatesData.length === 0) {
    return jobsData.map((row: any) => ({
      id: row.id,
      title: row.title,
      description: row.description ?? "",
      department: row.department ?? "General",
      status: row.status,
      seniorityFocus: row.seniority_focus ?? "Professional",
      persona: row.persona ?? "Professional",
      skills: row.skills ?? [],
      mustAskQuestions: row.must_ask_questions ?? [],
      metrics: metricsMap[row.id] ?? { views: 0, started: 0, completed: 0 },
      magic_link_token: row.magic_link_token ?? null,
    }));
  }

  const candidateJobMap: Record<string, string> = {};
  for (const candidate of candidatesData) {
    candidateJobMap[candidate.id] = candidate.job_id;
    metricsMap[candidate.job_id].views += 1;
  }

  const candidateIds = candidatesData.map((c: any) => c.id);
  
  const { data: interviewsData } = await supabase
    .from("interviews")
    .select("candidate_id, status")
    .in("candidate_id", candidateIds)
    .is("deleted_at", null);

  if (interviewsData) {
    const startedCandidates: Record<string, Set<string>> = {};
    const completedCandidates: Record<string, Set<string>> = {};

    for (const jobId of jobIds) {
      startedCandidates[jobId] = new Set();
      completedCandidates[jobId] = new Set();
    }

    for (const interview of interviewsData) {
      const candidateId = interview.candidate_id;
      const jobId = candidateJobMap[candidateId];
      if (!jobId) continue;

      if (interview.status === INTERVIEW_STATUS.IN_PROGRESS || interview.status === INTERVIEW_STATUS.COMPLETED || interview.status === INTERVIEW_STATUS.FAILED) {
        startedCandidates[jobId].add(candidateId);
      }

      if (interview.status === INTERVIEW_STATUS.COMPLETED) {
        completedCandidates[jobId].add(candidateId);
      }
    }

    for (const jobId of jobIds) {
      metricsMap[jobId].started = startedCandidates[jobId].size;
      metricsMap[jobId].completed = completedCandidates[jobId].size;
    }
  }

  return jobsData.map((row: any) => ({
    id: row.id,
    title: row.title,
    description: row.description ?? "",
    department: row.department ?? "General",
    status: row.status,
    seniorityFocus: row.seniority_focus ?? "Professional",
    persona: row.persona ?? "Professional",
    skills: row.skills ?? [],
    mustAskQuestions: row.must_ask_questions ?? [],
    metrics: metricsMap[row.id] ?? { views: 0, started: 0, completed: 0 },
    magic_link_token: row.magic_link_token ?? null,
  }));
}

export default async function JobsPage() {
  const jobs = await fetchJobsForOrg();

  return <JobsClient initialJobs={jobs} />;
}

