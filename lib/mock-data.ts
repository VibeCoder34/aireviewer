import type { Candidate, Job } from "@/lib/types";

const companyName = "Aireviewer";

export const buildJobEmailTemplates = (jobTitle: string): Job["emailTemplates"] => ({
  welcome: {
    enabled: true,
    subject: `Welcome to the ${jobTitle} interview process at {{company_name}}`,
    body:
      "Hi {{candidate_name}},\n\n" +
      "Thank you for your interest in the {{job_title}} role at {{company_name}}. " +
      "We are excited to move forward with your interview process.\n\n" +
      "You will receive your interview link and preparation details shortly.\n\n" +
      "Best regards,\n" +
      `${companyName} Talent Team`,
  },
  completion: {
    enabled: true,
    subject: `Thanks for completing your {{job_title}} interview`,
    body:
      "Hi {{candidate_name}},\n\n" +
      "Thank you for completing your interview for the {{job_title}} position at {{company_name}}.\n\n" +
      "Our team is now reviewing your responses and will share next steps soon.\n\n" +
      "Best regards,\n" +
      `${companyName} Talent Team`,
  },
  statusUpdate: {
    enabled: true,
    subject: `Update on your {{job_title}} application`,
    body:
      "Hi {{candidate_name}},\n\n" +
      "We wanted to share an update regarding your {{job_title}} application at {{company_name}}.\n\n" +
      "Your profile is currently under review, and we will follow up with the next decision stage as soon as possible.\n\n" +
      "Thank you for your time and interest.\n\n" +
      "Best regards,\n" +
      `${companyName} Talent Team`,
  },
});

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
    seniorityFocus: "Architectural",
    persona: "Professional",
    skills: ["React", "TypeScript", "Design Systems", "Accessibility"],
    mustAskQuestions: [
      "How would you design a scalable component API for a design system?",
      "Describe a trade-off you made between delivery speed and code quality.",
    ],
    metrics: {
      views: 1280,
      started: 246,
      completed: 103,
    },
    emailTemplates: buildJobEmailTemplates("Senior Frontend Engineer"),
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
    seniorityFocus: "Strategic",
    persona: "Stress-Tester",
    skills: ["Roadmapping", "Prioritization", "A/B Testing", "Stakeholder Management"],
    mustAskQuestions: [
      "Tell me about a product decision you reversed after data came in.",
      "How do you handle disagreement between engineering and sales priorities?",
    ],
    metrics: {
      views: 960,
      started: 188,
      completed: 58,
    },
    emailTemplates: buildJobEmailTemplates("Product Manager"),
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
    seniorityFocus: "Professional",
    persona: "Friendly",
    skills: ["Sourcing", "Structured Interviewing", "Employer Branding"],
    mustAskQuestions: [
      "How do you recover candidate trust after a delayed hiring process?",
      "Walk through your framework for debrief calibration.",
    ],
    metrics: {
      views: 220,
      started: 32,
      completed: 7,
    },
    emailTemplates: buildJobEmailTemplates("Talent Acquisition Partner"),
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
    seniorityFocus: "Foundational",
    persona: "Professional",
    skills: ["SQL", "Looker", "Data Storytelling", "Experiment Analysis"],
    mustAskQuestions: [
      "Explain a time your analysis changed a business decision.",
      "How do you communicate uncertainty in a dashboard recommendation?",
    ],
    metrics: {
      views: 740,
      started: 141,
      completed: 96,
    },
    emailTemplates: buildJobEmailTemplates("Data Analyst"),
  },
  {
    id: "550e8400-e29b-41d4-a716-446655440005",
    title: "Enterprise Account Executive",
    description: "Own full-cycle enterprise deals and build strategic account plans.",
    department: "Sales",
    instructions:
      "Evaluate discovery discipline, negotiation under pressure, and executive storytelling.",
    status: "Archived",
    slug: "enterprise-account-executive",
    aiFocus: "Behavioral",
    seniorityFocus: "Strategic",
    persona: "Stress-Tester",
    skills: ["MEDDICC", "Enterprise Negotiation", "Pipeline Forecasting"],
    mustAskQuestions: [
      "How do you rescue a quarter when your top two deals slip?",
      "Describe your approach to multithreaded enterprise account mapping.",
    ],
    metrics: {
      views: 1820,
      started: 312,
      completed: 39,
    },
    emailTemplates: buildJobEmailTemplates("Enterprise Account Executive"),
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
    score: 94,
    verdict: "Highly Recommended",
    status: "Shortlisted",
    skills: ["React", "TypeScript", "Design Systems", "Accessibility"],
    interviewDuration: "24 min",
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
    score: 82,
    verdict: "Recommended",
    status: "Screening",
    skills: ["Roadmapping", "Prioritization", "A/B Testing"],
    interviewDuration: "31 min",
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
    score: 61,
    verdict: "Maybe",
    status: "Screening",
    skills: ["SQL", "Looker", "Data Storytelling"],
    interviewDuration: "27 min",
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
    score: 45,
    verdict: "Not Recommended",
    status: "Rejected",
    skills: ["Sourcing", "Structured Interviewing", "Candidate Experience"],
    interviewDuration: "19 min",
  },
];

export const jobDepartmentOptions = ["Engineering", "Product", "People", "Data", "Sales"] as const;
