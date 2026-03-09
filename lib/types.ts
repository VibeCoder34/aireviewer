export type JobStatus = "Live" | "Draft";

export type AIFocus = "Technical" | "Behavioral" | "Soft Skills";

export type Job = {
  id: string;
  title: string;
  description: string;
  department: string;
  instructions: string;
  status: JobStatus;
  slug: string;
  aiFocus: AIFocus;
};

export type CandidateSentiment = "Confident" | "Hesitant" | "Highly Technical";

export type CandidateSource = "Magic Link" | "Manual";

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
};
