"use client";

import {
  ArrowUpDown,
  Briefcase,
  Check,
  Clock,
  Download,
  Filter,
  Loader2,
  Search,
  Users,
  X,
  Zap,
} from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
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

type Candidate = {
  id: string;
  jobId: string;
  name: string;
  email: string;
  role: string;
  source: string;
  sentiment: string;
  completionRate: number;
  evaluatedAt: string;
  score: number;
  verdict: string;
  status: string;
  skills: string[];
  interviewDuration: string;
  interviewId: string | null;
};

type Job = {
  id: string;
  title: string;
  status: string;
};

type SortKey = "score" | "date";
type SortDirection = "asc" | "desc";

const candidateStatuses = ["Screening", "Shortlisted", "Rejected", "Hired"];
const verdictOptions = ["Highly Recommended", "Recommended", "Maybe", "Not Recommended", "Not Evaluated"];

function sentimentVariant(sentiment: string): "default" | "secondary" | "outline" {
  if (sentiment === "Confident") return "default";
  if (sentiment === "Highly Technical") return "secondary";
  return "outline";
}

function scoreBadgeClass(score: number) {
  if (score >= 85) return "border-emerald-500/40 bg-emerald-500/10 text-emerald-700";
  if (score >= 70) return "border-sky-500/40 bg-sky-500/10 text-sky-700";
  if (score >= 55) return "border-amber-500/40 bg-amber-500/10 text-amber-700";
  return "border-rose-500/40 bg-rose-500/10 text-rose-700";
}

function verdictClass(verdict: string) {
  if (verdict === "Highly Recommended") {
    return "border-emerald-500/40 bg-emerald-500/10 text-emerald-700";
  }
  if (verdict === "Recommended") {
    return "border-sky-500/40 bg-sky-500/10 text-sky-700";
  }
  if (verdict === "Maybe") {
    return "border-amber-500/40 bg-amber-500/10 text-amber-700";
  }
  return "border-rose-500/40 bg-rose-500/10 text-rose-700";
}

function VerdictBadge({ verdict }: { verdict: string }) {
  return <Badge className={verdictClass(verdict)}>{verdict}</Badge>;
}

function csvCell(value: string | number) {
  const encoded = String(value).replaceAll('"', '""');
  return `"${encoded}"`;
}

export default function CandidatesPage() {
  const [isLoading, setIsLoading] = React.useState(true);
  const [isUpdating, setIsUpdating] = React.useState(false);
  const [candidates, setCandidates] = React.useState<Candidate[]>([]);
  const [jobs, setJobs] = React.useState<Job[]>([]);
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [jobIdFilter, setJobIdFilter] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [verdictFilter, setVerdictFilter] = React.useState("all");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [sortConfig, setSortConfig] = React.useState<{ key: SortKey; direction: SortDirection }>({
    key: "date",
    direction: "desc",
  });

  const fetchCandidates = React.useCallback(async () => {
    setIsLoading(true);

    try {
      const params = new URLSearchParams();
      if (jobIdFilter !== "all") params.set("jobId", jobIdFilter);
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (verdictFilter !== "all") params.set("verdict", verdictFilter);
      if (searchQuery) params.set("search", searchQuery);
      params.set("sortBy", sortConfig.key);
      params.set("sortDir", sortConfig.direction);

      const response = await fetch(`/api/candidates?${params.toString()}`);

      if (!response.ok) {
        throw new Error("Failed to fetch candidates");
      }

      const data = (await response.json()) as { candidates: Candidate[] };
      setCandidates(data.candidates);
    } catch (error) {
      toast.error("Failed to load candidates");
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  }, [jobIdFilter, statusFilter, verdictFilter, searchQuery, sortConfig]);

  const fetchJobs = React.useCallback(async () => {
    try {
      const response = await fetch("/api/jobs/list");

      if (!response.ok) {
        throw new Error("Failed to fetch jobs");
      }

      const data = (await response.json()) as { jobs: Job[] };
      setJobs(data.jobs);
    } catch (error) {
      console.error("Failed to load jobs:", error);
    }
  }, []);

  React.useEffect(() => {
    void fetchJobs();
  }, [fetchJobs]);

  React.useEffect(() => {
    void fetchCandidates();
  }, [fetchCandidates]);

  React.useEffect(() => {
    const allowedIds = new Set(candidates.map((candidate) => candidate.id));
    setSelectedIds((prev) => prev.filter((id) => allowedIds.has(id)));
  }, [candidates]);

  const allSelected = candidates.length > 0 && selectedIds.length === candidates.length;

  function toggleAll(checked: boolean) {
    if (checked) {
      setSelectedIds(candidates.map((candidate) => candidate.id));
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

  function handleSort(key: SortKey) {
    setSortConfig((prev) => {
      if (prev.key === key) {
        return { key, direction: prev.direction === "asc" ? "desc" : "asc" };
      }
      return { key, direction: "desc" };
    });
  }

  async function updateStatus(candidateId: string, status: string) {
    setIsUpdating(true);

    try {
      const response = await fetch("/api/candidates", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ candidateIds: [candidateId], status }),
      });

      if (!response.ok) {
        throw new Error("Failed to update status");
      }

      setCandidates((prev) =>
        prev.map((candidate) =>
          candidate.id === candidateId ? { ...candidate, status } : candidate
        )
      );

      toast.success("Status updated");
    } catch (error) {
      toast.error("Failed to update status");
      console.error(error);
    } finally {
      setIsUpdating(false);
    }
  }

  async function updateSelectedStatus(status: string) {
    if (selectedIds.length === 0) return;

    setIsUpdating(true);

    try {
      const response = await fetch("/api/candidates", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ candidateIds: selectedIds, status }),
      });

      if (!response.ok) {
        throw new Error("Failed to update status");
      }

      const selectedSet = new Set(selectedIds);
      setCandidates((prev) =>
        prev.map((candidate) =>
          selectedSet.has(candidate.id) ? { ...candidate, status } : candidate
        )
      );

      toast.success(`${selectedIds.length} candidates updated`);
      setSelectedIds([]);
    } catch (error) {
      toast.error("Failed to update candidates");
      console.error(error);
    } finally {
      setIsUpdating(false);
    }
  }

  function exportSelectedToCsv() {
    const selectedSet = new Set(selectedIds);
    const exportRows = candidates.filter((candidate) => selectedSet.has(candidate.id));
    if (exportRows.length === 0) return;

    const header = [
      "Name",
      "Email",
      "Role",
      "Score",
      "Verdict",
      "Status",
      "Interview Duration",
      "Evaluated At",
    ];

    const csv = [
      header.join(","),
      ...exportRows.map((candidate) =>
        [
          csvCell(candidate.name),
          csvCell(candidate.email),
          csvCell(candidate.role),
          csvCell(candidate.score),
          csvCell(candidate.verdict),
          csvCell(candidate.status),
          csvCell(candidate.interviewDuration),
          csvCell(candidate.evaluatedAt),
        ].join(",")
      ),
    ].join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "selected-candidates.csv";
    link.click();
    URL.revokeObjectURL(url);

    toast.success(`Exported ${exportRows.length} candidates`);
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
          </div>

          <div className="rounded-lg border border-border/80 bg-muted/20 p-4">
            <p className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <Filter className="h-3.5 w-3.5" />
              Filters
            </p>
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <div className="flex flex-col gap-1.5">
                <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Briefcase className="h-3.5 w-3.5" />
                  Job / Role
                </label>
                <Select value={jobIdFilter} onValueChange={setJobIdFilter}>
                  <SelectTrigger className="w-full sm:w-[240px]">
                    <SelectValue placeholder="All Jobs" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Jobs</SelectItem>
                    {jobs.map((job) => (
                      <SelectItem key={job.id} value={job.id}>
                        {job.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-muted-foreground">Status</label>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-full sm:w-[160px]">
                    <SelectValue placeholder="All" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All</SelectItem>
                    {candidateStatuses.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-muted-foreground">Verdict</label>
                <Select value={verdictFilter} onValueChange={setVerdictFilter}>
                  <SelectTrigger className="w-full sm:w-[180px]">
                    <SelectValue placeholder="All" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All</SelectItem>
                    {verdictOptions.map((v) => (
                      <SelectItem key={v} value={v}>
                        {v}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-1 flex-col gap-1.5 sm:min-w-[200px]">
                <label className="text-xs font-medium text-muted-foreground">Search</label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Name or email..."
                    className="pl-8"
                  />
                </div>
              </div>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
              <span className="font-medium text-foreground">{candidates.length}</span> candidates
            </p>
          </div>
        </div>

        <Card className="transition-colors hover:border-primary/50">
          <CardHeader>
            <CardTitle className="text-base">Candidate Pipeline</CardTitle>
          </CardHeader>
          <CardContent>
            {selectedIds.length > 0 ? (
              <div className="mb-4 flex flex-col gap-2 rounded-lg border border-border/70 bg-muted/30 p-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm font-medium">{selectedIds.length} selected</p>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void updateSelectedStatus("Shortlisted")}
                    disabled={isUpdating}
                  >
                    {isUpdating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                    Move to Shortlist
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void updateSelectedStatus("Rejected")}
                    disabled={isUpdating}
                  >
                    <X className="h-4 w-4" />
                    Reject Selected
                  </Button>
                  <Button variant="outline" size="sm" onClick={exportSelectedToCsv}>
                    <Download className="h-4 w-4" />
                    Export to CSV
                  </Button>
                </div>
              </div>
            ) : null}

            {isLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <Skeleton key={idx} className="h-12 w-full" />
                ))}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table className="min-w-[980px]">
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
                      <TableHead>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="-ml-2 h-8 px-2"
                          onClick={() => handleSort("score")}
                        >
                          <Zap className="h-4 w-4" />
                          Score
                          <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground" />
                        </Button>
                      </TableHead>
                      <TableHead>Verdict</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Duration</TableHead>
                      <TableHead>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="-ml-2 h-8 px-2"
                          onClick={() => handleSort("date")}
                        >
                          Date
                          <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground" />
                        </Button>
                      </TableHead>
                      <TableHead className="text-right">Report</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {candidates.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={9} className="py-10 text-center text-muted-foreground">
                          {searchQuery || jobIdFilter !== "all" || statusFilter !== "all" || verdictFilter !== "all"
                            ? "No candidates match your filters."
                            : "No candidates yet. Share your job links to start receiving applications."}
                        </TableCell>
                      </TableRow>
                    ) : (
                      candidates.map((candidate) => (
                        <TableRow key={candidate.id}>
                          <TableCell className="w-10">
                            <Checkbox
                              checked={selectedIds.includes(candidate.id)}
                              onCheckedChange={(value) => toggleOne(candidate.id, Boolean(value))}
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
                                <div className="mt-1">
                                  <Badge variant="outline" className="text-[10px]">
                                    {candidate.source}
                                  </Badge>
                                </div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <p className="text-sm font-medium">{candidate.role}</p>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1.5">
                              {candidate.score > 0 ? (
                                <Badge className={scoreBadgeClass(candidate.score)}>
                                  <Zap className="h-3.5 w-3.5" />
                                  {candidate.score}
                                </Badge>
                              ) : (
                                <Badge variant="outline">N/A</Badge>
                              )}
                              <Badge variant={sentimentVariant(candidate.sentiment)}>
                                {candidate.sentiment}
                              </Badge>
                            </div>
                          </TableCell>
                          <TableCell>
                            <VerdictBadge verdict={candidate.verdict} />
                          </TableCell>
                          <TableCell>
                            <Select
                              value={candidate.status}
                              onValueChange={(value) => void updateStatus(candidate.id, value)}
                              disabled={isUpdating}
                            >
                              <SelectTrigger className="w-[150px]">
                                <SelectValue placeholder="Set status" />
                              </SelectTrigger>
                              <SelectContent>
                                {candidateStatuses.map((status) => (
                                  <SelectItem key={status} value={status}>
                                    {status}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell>
                            <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                              <Clock className="h-3.5 w-3.5" />
                              {candidate.interviewDuration}
                            </span>
                          </TableCell>
                          <TableCell className="text-muted-foreground">{candidate.evaluatedAt}</TableCell>
                          <TableCell className="text-right">
                            <Button
                              asChild
                              variant="outline"
                              size="sm"
                              disabled={!candidate.interviewId}
                            >
                              <Link href={`/review/${candidate.interviewId ?? candidate.id}`}>
                                Open Report
                              </Link>
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
