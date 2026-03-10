 "use server";

import { revalidatePath } from "next/cache";

import { createClientServer } from "@/lib/supabase/server";
import type { JobStatus, Persona, SeniorityFocus } from "@/lib/types";

type CreateJobInput = {
  title: string;
  description: string;
  department: string;
  status: JobStatus;
  seniorityFocus: SeniorityFocus;
  persona: Persona;
  skills: string[];
  mustAskQuestions: string[];
};

type UpdateJobInput = {
  title: string;
  description: string;
  department: string;
  seniorityFocus: SeniorityFocus;
  persona: Persona;
  skills: string[];
  mustAskQuestions: string[];
};

function buildAiInstructions(input: CreateJobInput) {
  const skillsPart =
    input.skills.length > 0 ? `Key skills to emphasize: ${input.skills.join(", ")}.` : "";

  const questionsPart =
    input.mustAskQuestions.length > 0
      ? `Must-ask questions: ${input.mustAskQuestions.join(" | ")}.`
      : "";

  return [
    `Seniority focus: ${input.seniorityFocus}.`,
    `Interview persona: ${input.persona}.`,
    skillsPart,
    questionsPart,
    "Use these details to guide the AI's interview behavior and scoring.",
  ]
    .filter(Boolean)
    .join(" ");
}

export async function createJob(input: CreateJobInput) {
  const supabase = await createClientServer();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    throw userError;
  }

  if (!user) {
    throw new Error("User not authenticated");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("org_id")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    throw profileError;
  }

  if (!profile?.org_id) {
    throw new Error("User profile is missing an organization");
  }

  const ai_instructions = buildAiInstructions(input);

  const { error: insertError } = await supabase.from("jobs").insert({
    title: input.title,
    description: input.description,
    department: input.department,
    status: input.status,
    ai_instructions,
    org_id: profile.org_id,
  });

  if (insertError) {
    // Surface a clearer error message in the console / logs
    console.error("Failed to insert job", insertError);
    throw new Error(insertError.message || "Failed to insert job");
  }

  revalidatePath("/jobs");
}

export async function updateJobStatus(jobId: string, status: JobStatus) {
  const supabase = await createClientServer();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    throw userError;
  }

  if (!user) {
    throw new Error("User not authenticated");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("org_id")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    throw profileError;
  }

  if (!profile?.org_id) {
    throw new Error("User profile is missing an organization");
  }

  const { error: updateError } = await supabase
    .from("jobs")
    .update({ status })
    .eq("id", jobId)
    .eq("org_id", profile.org_id);

  if (updateError) {
    console.error("Failed to update job status", updateError);
    throw new Error(updateError.message || "Failed to update job status");
  }

  revalidatePath("/jobs");
}

export async function updateJob(jobId: string, input: UpdateJobInput) {
  const supabase = await createClientServer();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    throw userError;
  }

  if (!user) {
    throw new Error("User not authenticated");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("org_id")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    throw profileError;
  }

  if (!profile?.org_id) {
    throw new Error("User profile is missing an organization");
  }

  const ai_instructions = buildAiInstructions({
    ...input,
    status: "Draft",
  });

  const { error: updateError } = await supabase
    .from("jobs")
    .update({
      title: input.title,
      description: input.description,
      department: input.department,
      ai_instructions,
    })
    .eq("id", jobId)
    .eq("org_id", profile.org_id);

  if (updateError) {
    console.error("Failed to update job", updateError);
    throw new Error(updateError.message || "Failed to update job");
  }

  revalidatePath("/jobs");
}


