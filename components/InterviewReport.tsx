"use client";

import {
  AlertCircle,
  BadgeCheck,
  CircleX,
  PlayCircle,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import * as React from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type Verdict = "Strong Hire" | "Proceed to Technical" | "Reject";

type InterviewReportProps = {
  candidateName: string;
  matchScore: number;
  keyStrengths: string[];
  redFlags: string[];
  verdict: Verdict;
  recordingUrl?: string | null;
};

const verdictStyle: Record<
  Verdict,
  {
    title: string;
    description: string;
    icon: typeof ShieldCheck;
    alertClass: string;
    badgeVariant: "default" | "secondary" | "destructive";
  }
> = {
  "Strong Hire": {
    title: "Strong Hire",
    description: "Candidate demonstrates high readiness and strong role alignment.",
    icon: ShieldCheck,
    alertClass: "border-primary/30 bg-primary/5 [&>svg]:text-primary",
    badgeVariant: "default",
  },
  "Proceed to Technical": {
    title: "Proceed to Technical",
    description: "Candidate shows potential; validate technical depth in next round.",
    icon: TriangleAlert,
    alertClass: "border-border bg-secondary/40 [&>svg]:text-foreground",
    badgeVariant: "secondary",
  },
  Reject: {
    title: "Reject",
    description: "Current signals suggest insufficient fit for this role.",
    icon: CircleX,
    alertClass: "border-destructive/30 bg-destructive/10 [&>svg]:text-destructive",
    badgeVariant: "destructive",
  },
};

export function InterviewReport({
  candidateName,
  matchScore,
  keyStrengths,
  redFlags,
  verdict,
  recordingUrl = null,
}: InterviewReportProps) {
  const clampedScore = Math.max(0, Math.min(100, matchScore));
  const verdictConfig = verdictStyle[verdict];
  const VerdictIcon = verdictConfig.icon;

  return (
    <section className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 md:px-6">
      <Card className="border-border/90 shadow-sm">
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Candidate</p>
            <CardTitle className="text-2xl tracking-tight md:text-3xl">{candidateName}</CardTitle>
            {recordingUrl ? (
              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm" className="mt-3">
                    <PlayCircle className="h-4 w-4" />
                    Watch Interview
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-3xl">
                  <DialogHeader>
                    <DialogTitle>Interview Recording</DialogTitle>
                    <DialogDescription>
                      Review the full candidate interview recording.
                    </DialogDescription>
                  </DialogHeader>
                  <video
                    controls
                    src={recordingUrl}
                    className="mt-2 aspect-video w-full rounded-lg border border-border bg-black"
                  />
                </DialogContent>
              </Dialog>
            ) : (
              <p className="pt-2 text-xs text-muted-foreground">No interview recording uploaded.</p>
            )}
          </div>
          <div className="text-left sm:text-right">
            <p className="text-sm text-muted-foreground">Match Score</p>
            <p className="text-4xl font-semibold tracking-tight text-primary md:text-5xl">
              {clampedScore}
              <span className="text-xl text-muted-foreground">/100</span>
            </p>
            <Badge variant={verdictConfig.badgeVariant} className="mt-2">
              <BadgeCheck className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
              {verdict}
            </Badge>
          </div>
        </CardHeader>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="border-border/90">
          <CardHeader>
            <CardTitle className="text-lg">Key Strengths</CardTitle>
          </CardHeader>
          <CardContent>
            {keyStrengths.length > 0 ? (
              <ul className="space-y-2">
                {keyStrengths.map((strength) => (
                  <li key={strength} className="flex items-start gap-2 text-sm">
                    <BadgeCheck className="mt-0.5 h-4 w-4 text-primary" aria-hidden="true" />
                    <span>{strength}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No strengths were identified.</p>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/90">
          <CardHeader>
            <CardTitle className="text-lg">Red Flags</CardTitle>
          </CardHeader>
          <CardContent>
            {redFlags.length > 0 ? (
              <ul className="space-y-2">
                {redFlags.map((flag) => (
                  <li key={flag} className="flex items-start gap-2 text-sm">
                    <AlertCircle className="mt-0.5 h-4 w-4 text-destructive" aria-hidden="true" />
                    <span>{flag}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No significant red flags reported.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Alert className={verdictConfig.alertClass}>
        <VerdictIcon className="h-4 w-4" aria-hidden="true" />
        <AlertTitle>The Verdict: {verdictConfig.title}</AlertTitle>
        <AlertDescription>{verdictConfig.description}</AlertDescription>
      </Alert>
    </section>
  );
}
