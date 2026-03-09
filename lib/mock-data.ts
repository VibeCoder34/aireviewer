import type { Candidate, Job } from "@/lib/types";

export const mockJobs: Job[] = [
  {
    id: "550e8400-e29b-41d4-a716-446655440001",
    title: "Senior Frontend Engineer",
    description:
      "Build polished, accessible UI systems in a high-growth product environment.",
    department: "Engineering",
    instructions:
      "Assess React architecture depth, TypeScript clarity, and problem-solving under ambiguity.",
    status: "Live",
    slug: "senior-frontend-engineer",
    aiFocus: "Technical",
  },
  {
    id: "550e8400-e29b-41d4-a716-446655440002",
    title: "Product Manager",
    description: "Drive product strategy, prioritization, and stakeholder alignment.",
    department: "Product",
    instructions:
      "Evaluate roadmap framing, metric-first thinking, and communication with engineering.",
    status: "Live",
    slug: "product-manager",
    aiFocus: "Behavioral",
  },
  {
    id: "550e8400-e29b-41d4-a716-446655440003",
    title: "Talent Acquisition Partner",
    description: "Scale recruiting operations and improve candidate experience.",
    department: "People",
    instructions:
      "Focus on candidate calibration, hiring process optimization, and stakeholder management.",
    status: "Draft",
    slug: "talent-acquisition-partner",
    aiFocus: "Soft Skills",
  },
  {
    id: "550e8400-e29b-41d4-a716-446655440004",
    title: "Data Analyst",
    description: "Translate business questions into clear analyses and reporting.",
    department: "Data",
    instructions:
      "Test SQL depth, analytics storytelling, and ability to communicate uncertainty.",
    status: "Live",
    slug: "data-analyst",
    aiFocus: "Technical",
  },
];

export const mockCandidates: Candidate[] = [
  {
    id: "cand-1",
    jobId: "550e8400-e29b-41d4-a716-446655440001",
    name: "Aylin Demir",
    email: "aylin.demir@example.com",
    role: "Senior Frontend Engineer",
    source: "Magic Link",
    sentiment: "Confident",
    completionRate: 100,
    evaluatedAt: "2 hours ago",
  },
  {
    id: "cand-2",
    jobId: "550e8400-e29b-41d4-a716-446655440002",
    name: "Mert Kaya",
    email: "mert.kaya@example.com",
    role: "Product Manager",
    source: "Magic Link",
    sentiment: "Highly Technical",
    completionRate: 86,
    evaluatedAt: "5 hours ago",
  },
  {
    id: "cand-3",
    jobId: "550e8400-e29b-41d4-a716-446655440004",
    name: "Selin Aras",
    email: "selin.aras@example.com",
    role: "Data Analyst",
    source: "Magic Link",
    sentiment: "Hesitant",
    completionRate: 64,
    evaluatedAt: "1 day ago",
  },
  {
    id: "cand-4",
    jobId: "550e8400-e29b-41d4-a716-446655440003",
    name: "Deniz Kurt",
    email: "deniz.kurt@example.com",
    role: "Talent Acquisition Partner",
    source: "Magic Link",
    sentiment: "Confident",
    completionRate: 93,
    evaluatedAt: "2 days ago",
  },
];

export const jobDepartmentOptions = ["Engineering", "Product", "People", "Data"] as const;
