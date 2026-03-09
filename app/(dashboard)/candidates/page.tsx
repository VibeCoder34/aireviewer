"use client";

import { Archive, Download, Users } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { mockCandidates, mockJobs } from "@/lib/mock-data";
import type { Candidate } from "@/lib/types";

function sentimentVariant(sentiment: Candidate["sentiment"]): "default" | "secondary" | "outline" {
  if (sentiment === "Confident") return "default";
  if (sentiment === "Highly Technical") return "secondary";
  return "outline";
}

function CompletionRing({ value }: { value: number }) {
  const radius = 16;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.max(0, Math.min(100, value)) / 100) * circumference;

  return (
    <div className="relative h-10 w-10">
      <svg className="h-10 w-10 -rotate-90" viewBox="0 0 40 40" aria-hidden="true">
        <circle
          cx="20"
          cy="20"
          r={radius}
          stroke="var(--border)"
          strokeWidth="4"
          fill="transparent"
        />
        <circle
          cx="20"
          cy="20"
          r={radius}
          stroke="var(--primary)"
          strokeWidth="4"
          fill="transparent"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[10px] font-semibold">
        {value}%
      </span>
    </div>
  );
}

export default function CandidatesPage() {
  const [isLoading] = React.useState(false);
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [jobIdFilter, setJobIdFilter] = React.useState("all");

  const filteredCandidates = React.useMemo(
    () =>
      mockCandidates.filter((candidate) =>
        jobIdFilter === "all" ? true : candidate.jobId === jobIdFilter,
      ),
    [jobIdFilter],
  );

  React.useEffect(() => {
    const allowedIds = new Set(filteredCandidates.map((candidate) => candidate.id));
    setSelectedIds((prev) => prev.filter((id) => allowedIds.has(id)));
  }, [filteredCandidates]);

  const allSelected =
    filteredCandidates.length > 0 && selectedIds.length === filteredCandidates.length;

  function toggleAll(checked: boolean) {
    if (checked) {
      setSelectedIds(filteredCandidates.map((candidate) => candidate.id));
      return;
    }
    setSelectedIds([]);
  }

  function toggleOne(id: string, checked: boolean) {
    if (checked) {
      setSelectedIds((prev) => Array.from(new Set([...prev, id])));
      return;
    }
    setSelectedIds((prev) => prev.filter((item) => item !== id));
  }

  return (
    <main className="w-full bg-background px-4 py-6 md:px-8 lg:px-10">
      <div className="mx-auto w-full max-w-7xl space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
              <Users className="h-5 w-5 text-primary" />
              Candidate Analytics
            </h1>
            <Select value={jobIdFilter} onValueChange={setJobIdFilter}>
              <SelectTrigger className="w-full sm:w-[280px]">
                <SelectValue placeholder="Filter by job" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Jobs</SelectItem>
                {mockJobs.map((job) => (
                  <SelectItem key={job.id} value={job.id}>
                    {job.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled={selectedIds.length === 0}>
              <Download className="h-4 w-4" />
              Export to CSV
            </Button>
            <Button variant="outline" size="sm" disabled={selectedIds.length === 0}>
              <Archive className="h-4 w-4" />
              Archive Selected
            </Button>
          </div>
        </div>

        <Card className="transition-colors hover:border-primary/50">
          <CardHeader>
            <CardTitle className="text-base">Deep-Dive Candidate Table</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <Skeleton key={idx} className="h-12 w-full" />
                ))}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">
                      <Checkbox
                        checked={allSelected}
                        onCheckedChange={(value) => toggleAll(Boolean(value))}
                        aria-label="Select all candidates"
                      />
                    </TableHead>
                    <TableHead>Candidate Info</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead>AI Analysis</TableHead>
                    <TableHead>Completion Rate</TableHead>
                    <TableHead>Evaluation Date</TableHead>
                    <TableHead className="text-right">Report</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredCandidates.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">
                        No candidates found for this job yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredCandidates.map((candidate) => (
                      <TableRow key={candidate.id}>
                        <TableCell className="w-10">
                          <Checkbox
                            checked={selectedIds.includes(candidate.id)}
                            onCheckedChange={(value) =>
                              toggleOne(candidate.id, Boolean(value))
                            }
                            aria-label={`Select ${candidate.name}`}
                          />
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-muted text-xs font-semibold">
                              {candidate.name
                                .split(" ")
                                .slice(0, 2)
                                .map((chunk) => chunk[0])
                                .join("")}
                            </div>
                            <div>
                              <p className="text-sm font-medium">{candidate.name}</p>
                              <p className="text-xs text-muted-foreground">{candidate.email}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>{candidate.role}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{candidate.source}</Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={sentimentVariant(candidate.sentiment)}>
                            {candidate.sentiment}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <CompletionRing value={candidate.completionRate} />
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {candidate.evaluatedAt}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button asChild variant="outline" size="sm">
                            <Link href={`/review/${candidate.id}`}>Open Report</Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
