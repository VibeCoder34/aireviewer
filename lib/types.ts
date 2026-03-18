export type JobStatus = "Live" | "Draft" | "Archived";

export type AIFocus = "Technical" | "Behavioral" | "Soft Skills";

export type SeniorityFocus =
  | "Foundational"
  | "Professional"
  | "Architectural"
  | "Strategic";

export type Persona = "Professional" | "Stress-Tester" | "Friendly";

export type EmailTemplate = {
  enabled: boolean;
  subject: string;
  body: string;
};

export type JobEmailTemplates = {
  welcome: EmailTemplate;
  completion: EmailTemplate;
  statusUpdate: EmailTemplate;
};

export type Job = {
  id: string;
  title: string;
  description: string;
  department: string;
  instructions: string;
  status: JobStatus;
  slug: string;
  aiFocus: AIFocus;
  seniorityFocus: SeniorityFocus;
  persona: Persona;
  skills: string[];
  mustAskQuestions: string[];
  metrics: {
    views: number;
    started: number;
    completed: number;
  };
  emailTemplates: JobEmailTemplates;
};

export type CandidateSentiment = "Confident" | "Hesitant" | "Highly Technical";

export type CandidateSource = "Magic Link" | "Manual";

import type { CandidateStatusValue, InterviewVerdictValue } from "@/lib/constants";

/** @see CANDIDATE_STATUS in @/lib/constants */
export type CandidateVerdict = InterviewVerdictValue;

/** @see CANDIDATE_STATUS in @/lib/constants */
export type CandidateStatus = CandidateStatusValue;

export type Candidate = {
  id: string;
  jobId: string;
  name: string;
  email: string;
  role: string;
  source: CandidateSource;
  sentiment: CandidateSentiment;
  completionRate: number;
  evaluatedAt: string;
  score: number;
  verdict: CandidateVerdict;
  status: CandidateStatus;
  skills: string[];
  interviewDuration: string;
};
