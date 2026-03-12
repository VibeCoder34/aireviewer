"use client";

import { Briefcase, Plus, Star, Users, Zap } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type RecentCandidate = {
  id: string;
  name: string;
  position: string;
  score: number;
  status: string;
  isNew: boolean;
};

type TopPerformer = {
  name: string;
  role: string;
  score: number;
};

type DashboardStats = {
  activeJobs: number;
  totalInterviews: number;
  hoursSaved: string;
  candidateQuality: number;
  recentCandidates: RecentCandidate[];
  topPerformers: TopPerformer[];
  weeklyChange: {
    jobs: number;
    interviews: number;
  };
};

function scoreBadge(score: number) {
  if (score > 80) return "default";
  if (score >= 50) return "secondary";
  return "destructive";
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <Skeleton key={idx} className="h-30 w-full" />
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-5">
        <Skeleton className="h-80 xl:col-span-3" />
        <Skeleton className="h-80 xl:col-span-2" />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [isLoading, setIsLoading] = React.useState(true);
  const [stats, setStats] = React.useState<DashboardStats | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    async function fetchStats() {
      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch("/api/dashboard/stats");

        if (!response.ok) {
          throw new Error("Failed to fetch dashboard stats");
        }

        const data = (await response.json()) as DashboardStats;
        setStats(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "An error occurred");
      } finally {
        setIsLoading(false);
      }
    }

    void fetchStats();
  }, []);

  const estimatedROI = stats
    ? `$${Math.round(parseInt(stats.hoursSaved) * 60).toLocaleString()}`
    : "$0";

  return (
    <main className="w-full bg-background px-4 py-6 md:px-8 lg:px-10">
      <div className="mx-auto w-full max-w-7xl space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
              Recruiter Console
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Track interview progress and candidate quality in real time.
            </p>
          </div>
          <Button asChild>
            <Link href="/jobs">
              <Plus className="h-4 w-4" />
              New Interview
            </Link>
          </Button>
        </div>

        {isLoading ? <DashboardSkeleton /> : null}

        {error ? (
          <Card className="border-destructive/50 bg-destructive/10">
            <CardContent className="py-8 text-center">
              <p className="text-destructive">{error}</p>
              <Button
                variant="outline"
                className="mt-4"
                onClick={() => window.location.reload()}
              >
                Retry
              </Button>
            </CardContent>
          </Card>
        ) : null}

        {!isLoading && !error && stats ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Card className="transition-colors hover:border-primary/50">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                    <Briefcase className="h-4 w-4 text-primary" />
                    Active Jobs
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-semibold tracking-tight">{stats.activeJobs}</p>
                  <p className="text-sm text-muted-foreground">
                    {stats.weeklyChange.jobs > 0
                      ? `+${stats.weeklyChange.jobs} from last week`
                      : "No new jobs this week"}
                  </p>
                </CardContent>
              </Card>

              <Card className="transition-colors hover:border-primary/50">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                    <Users className="h-4 w-4 text-primary" />
                    Total AI Interviews
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-semibold tracking-tight">{stats.totalInterviews}</p>
                  <p className="text-sm text-muted-foreground">Last 30 days</p>
                </CardContent>
              </Card>

              <Card className="transition-colors hover:border-primary/50">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                    <Zap className="h-4 w-4 text-primary" />
                    Hours Saved
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-semibold tracking-tight">{stats.hoursSaved}</p>
                  <p className="text-sm text-muted-foreground">Estimated ROI: {estimatedROI}</p>
                </CardContent>
              </Card>

              <Card className="transition-colors hover:border-primary/50">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                    <Star className="h-4 w-4 text-primary" />
                    Candidate Quality
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-semibold tracking-tight">
                    {stats.candidateQuality > 0 ? `${stats.candidateQuality}%` : "N/A"}
                  </p>
                  <p className="text-sm text-muted-foreground">Based on AI Evaluation</p>
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-6 xl:grid-cols-5">
              <Card className="transition-colors hover:border-primary/50 xl:col-span-3">
                <CardHeader>
                  <CardTitle className="text-base">Recent Candidates</CardTitle>
                </CardHeader>
                <CardContent>
                  {stats.recentCandidates.length === 0 ? (
                    <div className="py-8 text-center text-muted-foreground">
                      <p>No candidates yet.</p>
                      <p className="text-sm">Share your job links to start receiving applications.</p>
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Candidate Name</TableHead>
                          <TableHead>Position</TableHead>
                          <TableHead>AI Score</TableHead>
                          <TableHead className="text-right">Action</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {stats.recentCandidates.map((candidate) => (
                          <TableRow key={candidate.id}>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <span className="font-medium">{candidate.name}</span>
                                {candidate.isNew ? <Badge variant="secondary">New</Badge> : null}
                              </div>
                            </TableCell>
                            <TableCell>{candidate.position}</TableCell>
                            <TableCell>
                              {candidate.score > 0 ? (
                                <Badge variant={scoreBadge(candidate.score)}>
                                  {candidate.score}/100
                                </Badge>
                              ) : (
                                <Badge variant="outline">Pending</Badge>
                              )}
                            </TableCell>
                            <TableCell className="text-right">
                              <Button size="sm" variant="outline" asChild>
                                <Link href={`/review/${candidate.id}`}>Quick View</Link>
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>

              <Card className="transition-colors hover:border-primary/50 xl:col-span-2">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Star className="h-4 w-4 text-primary" />
                    Top Performers
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {stats.topPerformers.length === 0 ? (
                    <div className="py-8 text-center text-muted-foreground">
                      <p>No top performers yet.</p>
                      <p className="text-sm">Complete some interviews to see rankings.</p>
                    </div>
                  ) : (
                    <ul className="space-y-3">
                      {stats.topPerformers.map((candidate, idx) => (
                        <li
                          key={`${candidate.name}-${idx}`}
                          className="flex items-center justify-between rounded-lg border border-border bg-background/70 px-3 py-2"
                        >
                          <div>
                            <p className="text-sm font-medium">{candidate.name}</p>
                            <p className="text-xs text-muted-foreground">{candidate.role}</p>
                          </div>
                          <span className="inline-flex items-center gap-1 text-sm font-semibold">
                            <Star className="h-3.5 w-3.5 text-amber-500" />
                            {candidate.score}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </div>
          </>
        ) : null}
      </div>
    </main>
  );
}
