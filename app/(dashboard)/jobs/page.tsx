import { createClientServer } from "@/lib/supabase/server";
import { JobsClient } from "./JobsClient";

type JobsPageJob = {
  id: string;
  title: string;
  description: string;
  department: string;
  status: "Live" | "Draft" | "Archived";
  seniorityFocus: "Foundational" | "Professional" | "Architectural" | "Strategic";
  persona: "Professional" | "Stress-Tester" | "Friendly";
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

  const { data, error } = await supabase
    .from("jobs")
    .select(["id", "title", "description", "department", "status", "magic_link_token"].join(","))
    .eq("org_id", profile.org_id)
    .order("created_at", { ascending: false });

  if (error || !data) {
    return [];
  }

  return data.map((row: any) => ({
    id: row.id,
    title: row.title,
    description: row.description ?? "",
    department: row.department ?? "General",
    status: row.status,
    seniorityFocus: "Professional",
    persona: "Professional",
    metrics: {
      views: 0,
      started: 0,
      completed: 0,
    },
    magic_link_token: row.magic_link_token ?? null,
  }));
}

export default async function JobsPage() {
  const jobs = await fetchJobsForOrg();

  return <JobsClient initialJobs={jobs} />;
}

