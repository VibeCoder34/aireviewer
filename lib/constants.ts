/**
 * Centralized enums and constants for candidate status, job status, interview status, and verdicts.
 * Use these instead of hardcoded strings to prevent typos and logic errors.
 */

/** ATS pipeline stages */
export const CANDIDATE_STATUS = {
  APPLIED: "Applied",
  INVITED: "Invited",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
  REJECTED: "Rejected",
} as const;

export type CandidateStatusValue =
  (typeof CANDIDATE_STATUS)[keyof typeof CANDIDATE_STATUS];

/** Ordered list for pipeline dropdowns and filters */
export const CANDIDATE_STATUS_LIST: CandidateStatusValue[] = [
  CANDIDATE_STATUS.APPLIED,
  CANDIDATE_STATUS.INVITED,
  CANDIDATE_STATUS.IN_PROGRESS,
  CANDIDATE_STATUS.COMPLETED,
  CANDIDATE_STATUS.REJECTED,
];

export const JOB_STATUS = {
  LIVE: "Live",
  DRAFT: "Draft",
  ARCHIVED: "Archived",
} as const;

export type JobStatusValue = (typeof JOB_STATUS)[keyof typeof JOB_STATUS];

export const INTERVIEW_STATUS = {
  PENDING: "PENDING",
  IN_PROGRESS: "IN_PROGRESS",
  COMPLETED: "COMPLETED",
  FAILED: "FAILED",
  EXPIRED: "EXPIRED",
} as const;

export type InterviewStatusValue =
  (typeof INTERVIEW_STATUS)[keyof typeof INTERVIEW_STATUS];

export const INTERVIEW_VERDICT = {
  HIGHLY_RECOMMENDED: "Highly Recommended",
  RECOMMENDED: "Recommended",
  MAYBE: "Maybe",
  NOT_RECOMMENDED: "Not Recommended",
} as const;

export type InterviewVerdictValue =
  (typeof INTERVIEW_VERDICT)[keyof typeof INTERVIEW_VERDICT];

/** Ordered list for display and validation (best to worst) */
export const INTERVIEW_VERDICT_LIST: InterviewVerdictValue[] = [
  INTERVIEW_VERDICT.HIGHLY_RECOMMENDED,
  INTERVIEW_VERDICT.RECOMMENDED,
  INTERVIEW_VERDICT.MAYBE,
  INTERVIEW_VERDICT.NOT_RECOMMENDED,
];

/** UI-only label when interview has not been evaluated yet */
export const VERDICT_NOT_EVALUATED = "Not Evaluated";
