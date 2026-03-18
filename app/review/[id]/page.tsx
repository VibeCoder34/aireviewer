"use client";

import {
  AlertTriangle,
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  Loader2,
  MessageSquare,
  Printer,
  RefreshCw,
  Share2,
} from "lucide-react";
import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { INTERVIEW_VERDICT, type InterviewVerdictValue } from "@/lib/constants";

type SkillScore = {
  skill: string;
  score: number;
  rationale: string;
};

type TranscriptAnalysisItem = {
  questionIndex: number;
  deepDive: string;
};

type TranscriptEntry = {
  role: "assistant" | "candidate";
  text: string;
  timestamp: string;
};

type Analysis = {
  overallScore: number;
  verdict: InterviewVerdictValue;
  summary: string;
  skillScores: SkillScore[];
  sentimentMetrics: {
    confidence: number;
    engagement: number;
    clarity: number;
  };
  strengths: string[];
  improvements: string[];
  transcriptAnalysis: TranscriptAnalysisItem[];
};

type InterviewData = {
  analysis: Analysis | null;
  transcript: TranscriptEntry[] | null;
  candidate: {
    name: string;
    email: string;
  };
  job: {
    title: string;
  };
  interviewDate: string;
  duration: string;
  recordingUrl: string | null;
};

function scoreRingColor(score: number) {
  if (score >= 85) return "var(--color-emerald-500)";
  if (score >= 70) return "var(--color-sky-500)";
  if (score >= 55) return "var(--color-amber-500)";
  return "var(--color-rose-500)";
}

function verdictBadgeClass(verdict: string) {
  switch (verdict) {
    case INTERVIEW_VERDICT.HIGHLY_RECOMMENDED:
      return "border-emerald-500/30 bg-emerald-500/10 text-emerald-700";
    case INTERVIEW_VERDICT.RECOMMENDED:
      return "border-sky-500/30 bg-sky-500/10 text-sky-700";
    case INTERVIEW_VERDICT.MAYBE:
      return "border-amber-500/30 bg-amber-500/10 text-amber-700";
    default:
      return "border-rose-500/30 bg-rose-500/10 text-rose-700";
  }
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

function LoadingState({ progress, message }: { progress: number; message: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/20 px-4">
      <Card className="w-full max-w-md border-border/80">
        <CardContent className="flex flex-col items-center gap-6 pt-8 pb-8">
          <div className="relative">
            <Loader2 className="h-12 w-12 animate-spin text-primary" />
          </div>
          <div className="w-full space-y-3 text-center">
            <p className="text-lg font-medium">{message}</p>
            <Progress value={progress} className="h-2" />
            <p className="text-sm text-muted-foreground">{progress}% complete</p>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/20 px-4">
      <Card className="w-full max-w-md border-destructive/30 bg-destructive/5">
        <CardContent className="flex flex-col items-center gap-4 pt-8 pb-8 text-center">
          <AlertTriangle className="h-12 w-12 text-destructive" />
          <div>
            <p className="text-lg font-medium">Unable to load report</p>
            <p className="mt-1 text-sm text-muted-foreground">{message}</p>
          </div>
          <Button onClick={onRetry} variant="outline">
            <RefreshCw className="h-4 w-4" />
            Try Again
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}

export default function ReviewPage() {
  const params = useParams<{ id: string }>();
  const interviewId = params.id;
  const router = useRouter();
  const [interviewData, setInterviewData] = React.useState<InterviewData | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isAnalyzing, setIsAnalyzing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [analysisProgress, setAnalysisProgress] = React.useState(0);

  const fetchInterviewData = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/interviews/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ interviewId }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(payload.error ?? "Failed to fetch interview data");
      }

      const data = (await response.json()) as InterviewData;
      setInterviewData(data);

      if (!data.analysis && data.transcript && data.transcript.length > 0) {
        await triggerAnalysis();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred");
    } finally {
      setIsLoading(false);
    }
  }, [interviewId]);

  const triggerAnalysis = React.useCallback(async () => {
    setIsAnalyzing(true);
    setAnalysisProgress(10);

    const progressInterval = setInterval(() => {
      setAnalysisProgress((prev) => {
        if (prev >= 90) return prev;
        return prev + Math.random() * 15;
      });
    }, 500);

    try {
      const response = await fetch("/api/interviews/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ interviewId }),
      });

      clearInterval(progressInterval);
      setAnalysisProgress(100);

      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(payload.error ?? "Failed to analyze interview");
      }

      const result = (await response.json()) as { analysis: Analysis };
      
      setInterviewData((prev) => {
        if (!prev) return prev;
        return { ...prev, analysis: result.analysis };
      });

      toast.success("Analysis complete!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Analysis failed");
    } finally {
      setIsAnalyzing(false);
      setAnalysisProgress(0);
    }
  }, [interviewId]);

  React.useEffect(() => {
    void fetchInterviewData();
  }, [fetchInterviewData]);

  if (isLoading) {
    return <LoadingState progress={50} message="Loading interview data..." />;
  }

  if (isAnalyzing) {
    return <LoadingState progress={analysisProgress} message="AI is analyzing the interview..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={fetchInterviewData} />;
  }

  if (!interviewData) {
    return <ErrorState message="Interview not found" onRetry={fetchInterviewData} />;
  }

  const { analysis, transcript, candidate, job, interviewDate, duration, recordingUrl } = interviewData;

  if (!analysis) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-muted/20 px-4">
        <Card className="w-full max-w-md border-border/80">
          <CardContent className="flex flex-col items-center gap-4 pt-8 pb-8 text-center">
            <MessageSquare className="h-12 w-12 text-muted-foreground" />
            <div>
              <p className="text-lg font-medium">No analysis available</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {transcript && transcript.length > 0
                  ? "Click below to generate the AI analysis report."
                  : "This interview has no transcript to analyze."}
              </p>
            </div>
            {transcript && transcript.length > 0 && (
              <Button onClick={triggerAnalysis}>
                <RefreshCw className="h-4 w-4" />
                Generate Analysis
              </Button>
            )}
          </CardContent>
        </Card>
      </main>
    );
  }

  const transcriptWithAnalysis = transcript?.map((entry, idx) => {
    const analysisItem = analysis.transcriptAnalysis.find((a) => a.questionIndex === idx);
    return {
      speaker: entry.role === "assistant" ? "AI Interviewer" : "Candidate",
      text: entry.text,
      deepDive: analysisItem?.deepDive,
    };
  });

  function handlePrint() {
    window.print();
  }

  async function handleShare() {
    const shareData = {
      title: `Interview Report - ${candidate.name}`,
      text: "AI Interview Scorecard",
      url: window.location.href,
    };

    if (navigator.share) {
      await navigator.share(shareData);
      return;
    }

    await navigator.clipboard.writeText(window.location.href);
    toast.success("Link copied to clipboard");
  }

  return (
    <main className="min-h-screen w-full bg-muted/20 px-4 py-8 md:px-8">
      <div className="mx-auto w-full max-w-6xl space-y-6 rounded-xl border border-border/70 bg-background p-5 shadow-sm md:p-8">
        <header className="flex flex-col gap-3 border-b border-border/70 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => router.back()}
              className="shrink-0"
            >
              <ArrowLeft className="h-5 w-5" />
              <span className="sr-only">Go back</span>
            </Button>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">AI Interview Scorecard</h1>
              <p className="text-sm text-muted-foreground">
                Formal interview report for hiring team review.
              </p>
            </div>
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
              <OverallScoreRing score={analysis.overallScore} />
              <Badge className={verdictBadgeClass(analysis.verdict)}>
                <Award className="h-3.5 w-3.5" />
                {analysis.verdict}
              </Badge>
            </CardContent>
          </Card>

          <div className="space-y-4">
            <Card className="border-border/80">
              <CardHeader>
                <CardTitle className="text-lg">AI Verdict</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xl font-semibold tracking-tight">{analysis.verdict}</p>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{analysis.summary}</p>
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
                  <p className="font-medium">{job.title}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Interview Date</p>
                  <p className="font-medium">{interviewDate}</p>
                </div>
                <div className="md:col-span-2">
                  <p className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" />
                    Duration
                  </p>
                  <p className="font-medium">{duration}</p>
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
              {analysis.skillScores.map((skill) => (
                <div key={skill.skill} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">{skill.skill}</span>
                    <span className="text-muted-foreground">{skill.score}%</span>
                  </div>
                  <Progress value={skill.score} />
                  {skill.rationale && (
                    <p className="text-xs text-muted-foreground">{skill.rationale}</p>
                  )}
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
                <p className="text-2xl font-semibold">{analysis.sentimentMetrics.confidence}%</p>
              </div>
              <div className="rounded-md border border-border/80 p-3">
                <p className="text-xs text-muted-foreground">Engagement</p>
                <p className="text-2xl font-semibold">{analysis.sentimentMetrics.engagement}%</p>
              </div>
              <div className="rounded-md border border-border/80 p-3">
                <p className="text-xs text-muted-foreground">Speech Clarity</p>
                <p className="text-2xl font-semibold">{analysis.sentimentMetrics.clarity}%</p>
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
                {analysis.strengths.map((strength, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-sm">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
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
                {analysis.improvements.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-sm">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </section>

        {transcriptWithAnalysis && transcriptWithAnalysis.length > 0 && (
          <section>
            <Card className="border-border/80">
              <CardHeader>
                <CardTitle className="text-lg">Enhanced Transcript</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {transcriptWithAnalysis.map((line, idx) => {
                  const isCandidate = line.speaker === "Candidate";
                  return (
                    <div key={idx} className="space-y-2">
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
                      {line.deepDive && (
                        <div className="flex justify-end">
                          <div className="max-w-[90%] rounded-lg border border-violet-500/30 bg-violet-500/10 p-3 text-xs md:max-w-[65%]">
                            <p className="mb-1 inline-flex items-center gap-1 font-medium text-violet-800">
                              <MessageSquare className="h-3.5 w-3.5" />
                              AI Deep Dive
                            </p>
                            <p className="text-muted-foreground">{line.deepDive}</p>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
                {recordingUrl && (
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
                )}
              </CardContent>
            </Card>
          </section>
        )}
      </div>
    </main>
  );
}
