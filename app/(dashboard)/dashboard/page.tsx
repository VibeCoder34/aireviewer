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
  isNew?: boolean;
};

const recentCandidates: RecentCandidate[] = [
  { id: "c-101", name: "Aylin Demir", position: "Senior Frontend Dev", score: 91, isNew: true },
  { id: "c-102", name: "Mert Kaya", position: "Product Manager", score: 73 },
  { id: "c-103", name: "Selin Aras", position: "Data Analyst", score: 56, isNew: true },
  { id: "c-104", name: "Deniz Kurt", position: "UX Designer", score: 82 },
  { id: "c-105", name: "Emre Yilmaz", position: "AI Engineer", score: 88 },
];

const topPerformers = [
  { name: "Aylin Demir", role: "Senior Frontend Dev", score: 95 },
  { name: "Emre Yilmaz", role: "AI Engineer", score: 92 },
  { name: "Nehir Cakir", role: "Product Manager", score: 90 },
  { name: "Derin Aksoy", role: "Backend Engineer", score: 89 },
  { name: "Bora Aslan", role: "Data Analyst", score: 87 },
];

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
  const [isLoading] = React.useState(false);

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
            <Link href="/review/intv-1002">
              <Plus className="h-4 w-4" />
              New Interview
            </Link>
          </Button>
        </div>

        {isLoading ? <DashboardSkeleton /> : null}

        {!isLoading ? (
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
                  <p className="text-3xl font-semibold tracking-tight">12</p>
                  <p className="text-sm text-muted-foreground">+2 from last week</p>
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
                  <p className="text-3xl font-semibold tracking-tight">148</p>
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
                  <p className="text-3xl font-semibold tracking-tight">74h</p>
                  <p className="text-sm text-muted-foreground">Estimated ROI: $4,200</p>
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
                  <p className="text-3xl font-semibold tracking-tight">72%</p>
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
                      {recentCandidates.map((candidate) => (
                        <TableRow key={candidate.id}>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <span className="font-medium">{candidate.name}</span>
                              {candidate.isNew ? <Badge variant="secondary">New</Badge> : null}
                            </div>
                          </TableCell>
                          <TableCell>{candidate.position}</TableCell>
                          <TableCell>
                            <Badge variant={scoreBadge(candidate.score)}>{candidate.score}/100</Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button size="sm" variant="outline">
                              Quick View
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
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
                  <ul className="space-y-3">
                    {topPerformers.map((candidate) => (
                      <li
                        key={candidate.name}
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
                </CardContent>
              </Card>
            </div>
          </>
        ) : null}
      </div>
    </main>
  );
}
