"use client";

import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  MessageSquare,
  Printer,
  Share2,
} from "lucide-react";
import * as React from "react";
import { useParams } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { mockCandidates } from "@/lib/mock-data";

type TranscriptLine = {
  speaker: "AI Interviewer" | "Candidate";
  text: string;
  deepDive?: string;
};

type ReviewSnapshot = {
  summary: string;
  interviewDate: string;
  skillScores: Array<{ label: string; score: number }>;
  strengths: string[];
  improvements: string[];
  sentimentMetrics: {
    confidence: number;
    engagement: number;
    clarity: number;
  };
  transcript: TranscriptLine[];
};

function scoreRingColor(score: number) {
  if (score >= 85) return "var(--color-emerald-500)";
  if (score >= 70) return "var(--color-sky-500)";
  if (score >= 55) return "var(--color-amber-500)";
  return "var(--color-rose-500)";
}

function buildSkillScores(skills: string[], overallScore: number) {
  return skills.slice(0, 5).map((skill, idx) => {
    const variation = ((idx % 2 === 0 ? 6 : -5) + idx * 2) % 9;
    const bounded = Math.max(45, Math.min(99, overallScore + variation));
    return { label: skill, score: bounded };
  });
}

function buildReviewSnapshot(
  candidateName: string,
  overallScore: number,
  skills: string[],
): ReviewSnapshot {
  const engagementBoost = Math.min(8, skills.length * 2);
  const confidence = Math.max(40, Math.min(99, overallScore - 2));
  const engagement = Math.max(45, Math.min(99, overallScore - 6 + engagementBoost));
  const clarity = Math.max(42, Math.min(99, overallScore + 1));

  return {
    summary:
      `${candidateName} communicates with a structured approach and demonstrates clear ownership in examples. ` +
      `The interview reflects practical delivery experience, with room to deepen technical trade-off articulation in complex scenarios. ` +
      `Overall trajectory suggests strong team fit if the next round validates depth in architecture and execution details.`,
    interviewDate: "Mar 08, 2026",
    skillScores: buildSkillScores(skills, overallScore),
    strengths: [
      "Clear and concise communication under follow-up pressure",
      "Uses measurable outcomes when describing project impact",
      "Shows ownership and accountability in cross-functional delivery",
    ],
    improvements: [
      "Could go deeper on edge-case handling and resilience planning",
      "Architecture trade-offs were mentioned but not fully quantified",
      "Some answers were conceptually strong but lacked implementation-level detail",
    ],
    sentimentMetrics: {
      confidence,
      engagement,
      clarity,
    },
    transcript: [
      {
        speaker: "AI Interviewer",
        text: "Tell me about a recent project where you had to make a difficult technical decision.",
      },
      {
        speaker: "Candidate",
        text:
          "I redesigned our frontend state model to reduce re-renders and improved page interaction time by around 30%. " +
          "I prioritized maintainability over a short-term patch.",
      },
      {
        speaker: "AI Interviewer",
        text: "How did you validate this approach and align stakeholders?",
      },
      {
        speaker: "Candidate",
        text:
          "I ran a side-by-side benchmark, shared performance traces with product and engineering, and documented migration risks " +
          "before rollout. The team approved a phased release.",
        deepDive:
          "Aday performans etkisini sayisal verilerle destekliyor; ancak rollback stratejisini daha net anlatmasi teknik olgunlugu daha guclu gosterebilirdi.",
      },
      {
        speaker: "AI Interviewer",
        text: "Can you explain your approach to asynchronous workflows in this project?",
      },
      {
        speaker: "Candidate",
        text:
          "We split data fetching and UI rendering concerns, used retry logic for transient failures, and queued low-priority updates to avoid blocking user interactions.",
        deepDive:
          "Aday burada asenkron programlama mantigini kismen dogru kuruyor; ancak hata siniflandirma ve timeout politikalari konusunda daha fazla detay beklenirdi.",
      },
    ],
  };
}

function OverallScoreRing({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative h-40 w-40">
      <svg className="h-40 w-40 -rotate-90" viewBox="0 0 160 160" aria-hidden="true">
        <circle cx="80" cy="80" r={radius} stroke="var(--border)" strokeWidth="12" fill="transparent" />
        <circle
          cx="80"
          cy="80"
          r={radius}
          stroke={scoreRingColor(clamped)}
          strokeWidth="12"
          fill="transparent"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <p className="text-4xl font-semibold tracking-tight">{clamped}</p>
        <p className="text-xs text-muted-foreground">Overall Score</p>
      </div>
    </div>
  );
}

export default function ReviewPage() {
  const { id } = useParams<{ id: string }>();
  const [recordingUrl, setRecordingUrl] = React.useState<string | null>(null);
  const candidate = React.useMemo(() => mockCandidates.find((item) => item.id === id), [id]);

  const snapshot = React.useMemo(() => {
    if (!candidate) return null;
    return buildReviewSnapshot(
      candidate.name,
      candidate.score,
      candidate.skills,
    );
  }, [candidate]);

  React.useEffect(() => {
    async function fetchRecording() {
      try {
        const response = await fetch("/api/interviews/media", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ interviewId: id }),
        });

        if (!response.ok) {
          return;
        }

        const payload = (await response.json()) as { recordingUrl?: string | null };
        setRecordingUrl(payload.recordingUrl ?? null);
      } catch {
        // If media lookup fails, continue rendering the textual report.
      }
    }

    void fetchRecording();
  }, [id]);

  function handlePrint() {
    window.print();
  }

  async function handleShare() {
    const shareData = {
      title: `Interview Report - ${candidate?.name ?? "Candidate"}`,
      text: "AI Interview Scorecard",
      url: window.location.href,
    };

    if (navigator.share) {
      await navigator.share(shareData);
      return;
    }

    await navigator.clipboard.writeText(window.location.href);
  }

  if (!candidate || !snapshot) {
    return (
      <main className="min-h-screen w-full bg-background px-4 py-8 md:px-8">
        <Card className="mx-auto w-full max-w-4xl border-border/80 bg-card">
          <CardHeader>
            <CardTitle>Candidate report not found</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              We could not locate this interview report in mock data.
            </p>
          </CardContent>
        </Card>
      </main>
    );
  }

  return (
    <main className="min-h-screen w-full bg-muted/20 px-4 py-8 md:px-8">
      <div className="mx-auto w-full max-w-6xl space-y-6 rounded-xl border border-border/70 bg-background p-5 shadow-sm md:p-8">
        <header className="flex flex-col gap-3 border-b border-border/70 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">AI Interview Scorecard</h1>
            <p className="text-sm text-muted-foreground">
              Formal interview report for hiring team review.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={handlePrint}>
              <Printer className="h-4 w-4" />
              Print to PDF
            </Button>
            <Button variant="outline" onClick={() => void handleShare()}>
              <Share2 className="h-4 w-4" />
              Share with Team
            </Button>
          </div>
        </header>

        <section className="grid gap-4 lg:grid-cols-[280px_1fr]">
          <Card className="border-border/80">
            <CardContent className="flex flex-col items-center justify-center gap-2 pt-6">
              <OverallScoreRing score={candidate.score} />
              <Badge className="border-emerald-500/30 bg-emerald-500/10 text-emerald-700">
                <Award className="h-3.5 w-3.5" />
                {candidate.verdict}
              </Badge>
            </CardContent>
          </Card>

          <div className="space-y-4">
            <Card className="border-border/80">
              <CardHeader>
                <CardTitle className="text-lg">AI Verdict</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xl font-semibold tracking-tight">{candidate.verdict}</p>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{snapshot.summary}</p>
              </CardContent>
            </Card>

            <Card className="border-border/80">
              <CardHeader>
                <CardTitle className="text-lg">Candidate Details</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3 text-sm md:grid-cols-2">
                <div>
                  <p className="text-muted-foreground">Name</p>
                  <p className="font-medium">{candidate.name}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Email</p>
                  <p className="font-medium">{candidate.email}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Role</p>
                  <p className="font-medium">{candidate.role}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Interview Date</p>
                  <p className="font-medium">{snapshot.interviewDate}</p>
                </div>
                <div className="md:col-span-2">
                  <p className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" />
                    Duration
                  </p>
                  <p className="font-medium">{candidate.interviewDuration}</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        <section className="grid gap-4 lg:grid-cols-3">
          <Card className="border-border/80 lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-lg">Skills Analysis</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {snapshot.skillScores.map((skill) => (
                <div key={skill.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">{skill.label}</span>
                    <span className="text-muted-foreground">{skill.score}%</span>
                  </div>
                  <Progress value={skill.score} />
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="border-border/80">
            <CardHeader>
              <CardTitle className="text-lg">Sentiment Metrics</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="rounded-md border border-border/80 p-3">
                <p className="text-xs text-muted-foreground">Confidence Score</p>
                <p className="text-2xl font-semibold">{snapshot.sentimentMetrics.confidence}%</p>
              </div>
              <div className="rounded-md border border-border/80 p-3">
                <p className="text-xs text-muted-foreground">Engagement</p>
                <p className="text-2xl font-semibold">{snapshot.sentimentMetrics.engagement}%</p>
              </div>
              <div className="rounded-md border border-border/80 p-3">
                <p className="text-xs text-muted-foreground">Speech Clarity</p>
                <p className="text-2xl font-semibold">{snapshot.sentimentMetrics.clarity}%</p>
              </div>
            </CardContent>
          </Card>
        </section>

        <section className="grid gap-4 md:grid-cols-2">
          <Card className="border-emerald-500/25 bg-emerald-500/5">
            <CardHeader>
              <CardTitle className="text-lg">Key Strengths</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {snapshot.strengths.map((strength) => (
                  <li key={strength} className="flex items-start gap-2 text-sm">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-600" />
                    <span>{strength}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card className="border-amber-500/25 bg-amber-500/5">
            <CardHeader>
              <CardTitle className="text-lg">Areas for Improvement</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {snapshot.improvements.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-sm">
                    <AlertTriangle className="mt-0.5 h-4 w-4 text-amber-600" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </section>

        <section>
          <Card className="border-border/80">
            <CardHeader>
              <CardTitle className="text-lg">Enhanced Transcript</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {snapshot.transcript.map((line, idx) => {
                const isCandidate = line.speaker === "Candidate";
                return (
                  <div key={`${line.speaker}-${idx}`} className="space-y-2">
                    <div className={`flex ${isCandidate ? "justify-end" : "justify-start"}`}>
                      <div
                        className={`max-w-[90%] rounded-lg border px-4 py-3 text-sm md:max-w-[75%] ${
                          isCandidate
                            ? "border-sky-500/30 bg-sky-500/10"
                            : "border-border/80 bg-muted/30"
                        }`}
                      >
                        <p className="mb-1 text-xs font-medium text-muted-foreground">{line.speaker}</p>
                        <p className="leading-relaxed">{line.text}</p>
                      </div>
                    </div>
                    {line.deepDive ? (
                      <div className="flex justify-end">
                        <div className="max-w-[90%] rounded-lg border border-violet-500/30 bg-violet-500/10 p-3 text-xs md:max-w-[65%]">
                          <p className="mb-1 inline-flex items-center gap-1 font-medium text-violet-800">
                            <MessageSquare className="h-3.5 w-3.5" />
                            AI Deep Dive
                          </p>
                          <p className="text-muted-foreground">{line.deepDive}</p>
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })}
              {recordingUrl ? (
                <>
                  <div className="h-px w-full bg-border/80" />
                  <div>
                    <p className="mb-2 text-sm font-medium">Interview Recording</p>
                    <video
                      controls
                      src={recordingUrl}
                      className="aspect-video w-full rounded-lg border border-border/80 bg-black"
                    />
                  </div>
                </>
              ) : null}
            </CardContent>
          </Card>
        </section>
      </div>
    </main>
  );
}
