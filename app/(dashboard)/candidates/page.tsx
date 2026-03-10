"use client";

import { ArrowUpDown, Briefcase, Check, Clock, Download, Filter, Search, Users, X, Zap } from "lucide-react";
import Link from "next/link";
import * as React from "react";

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
import { mockCandidates, mockJobs } from "@/lib/mock-data";
import type { Candidate } from "@/lib/types";

function sentimentVariant(sentiment: Candidate["sentiment"]): "default" | "secondary" | "outline" {
  if (sentiment === "Confident") return "default";
  if (sentiment === "Highly Technical") return "secondary";
  return "outline";
}

type SortKey = "score" | "date";
type SortDirection = "asc" | "desc";

const candidateStatuses: Candidate["status"][] = ["Screening", "Shortlisted", "Rejected", "Hired"];

function scoreBadgeClass(score: number) {
  if (score >= 85) return "border-emerald-500/40 bg-emerald-500/10 text-emerald-700";
  if (score >= 70) return "border-sky-500/40 bg-sky-500/10 text-sky-700";
  if (score >= 55) return "border-amber-500/40 bg-amber-500/10 text-amber-700";
  return "border-rose-500/40 bg-rose-500/10 text-rose-700";
}

function verdictClass(verdict: Candidate["verdict"]) {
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

function VerdictBadge({ verdict }: { verdict: Candidate["verdict"] }) {
  return <Badge className={verdictClass(verdict)}>{verdict}</Badge>;
}

function parseRelativeMinutes(label: string) {
  const normalized = label.trim().toLowerCase();
  const match = normalized.match(/(\d+)\s+(minute|minutes|hour|hours|day|days)/);
  if (!match) return Number.POSITIVE_INFINITY;
  const amount = Number(match[1]);
  const unit = match[2];
  if (unit.startsWith("minute")) return amount;
  if (unit.startsWith("hour")) return amount * 60;
  return amount * 60 * 24;
}

function csvCell(value: string | number) {
  const encoded = String(value).replaceAll('"', '""');
  return `"${encoded}"`;
}

export default function CandidatesPage() {
  const [isLoading] = React.useState(false);
  const [candidates, setCandidates] = React.useState<Candidate[]>(mockCandidates);
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [jobIdFilter, setJobIdFilter] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState<Candidate["status"] | "all">("all");
  const [verdictFilter, setVerdictFilter] = React.useState<Candidate["verdict"] | "all">("all");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [sortConfig, setSortConfig] = React.useState<{ key: SortKey; direction: SortDirection }>({
    key: "date",
    direction: "asc",
  });

  const filteredCandidates = React.useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = candidates.filter((candidate) => {
      const inJob = jobIdFilter === "all" ? true : candidate.jobId === jobIdFilter;
      const inStatus = statusFilter === "all" ? true : candidate.status === statusFilter;
      const inVerdict = verdictFilter === "all" ? true : candidate.verdict === verdictFilter;
      const inSearch =
        query.length === 0
          ? true
          : candidate.name.toLowerCase().includes(query) ||
            candidate.email.toLowerCase().includes(query) ||
            candidate.role.toLowerCase().includes(query);
      return inJob && inStatus && inVerdict && inSearch;
    });

    return [...filtered].sort((a, b) => {
      let result = 0;
      if (sortConfig.key === "score") {
        result = a.score - b.score;
      } else {
        result = parseRelativeMinutes(a.evaluatedAt) - parseRelativeMinutes(b.evaluatedAt);
      }
      return sortConfig.direction === "asc" ? result : -result;
    });
  }, [candidates, jobIdFilter, statusFilter, verdictFilter, searchQuery, sortConfig]);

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

  function handleSort(key: SortKey) {
    setSortConfig((prev) => {
      if (prev.key === key) {
        return { key, direction: prev.direction === "asc" ? "desc" : "asc" };
      }
      return { key, direction: "desc" };
    });
  }

  function updateStatus(candidateId: string, status: Candidate["status"]) {
    setCandidates((prev) =>
      prev.map((candidate) => (candidate.id === candidateId ? { ...candidate, status } : candidate)),
    );
  }

  function updateSelectedStatus(status: Candidate["status"]) {
    if (selectedIds.length === 0) return;
    const selectedSet = new Set(selectedIds);
    setCandidates((prev) =>
      prev.map((candidate) =>
        selectedSet.has(candidate.id) ? { ...candidate, status } : candidate,
      ),
    );
    setSelectedIds([]);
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
      "Skills",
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
          csvCell(candidate.skills.join(" | ")),
          csvCell(candidate.evaluatedAt),
        ].join(","),
      ),
    ].join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "selected-candidates.csv";
    link.click();
    URL.revokeObjectURL(url);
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
              Filtreleme
            </p>
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <div className="flex flex-col gap-1.5">
                <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Briefcase className="h-3.5 w-3.5" />
                  İş ilanı / Role
                </label>
                <Select value={jobIdFilter} onValueChange={setJobIdFilter}>
                  <SelectTrigger className="w-full sm:w-[240px]">
                    <SelectValue placeholder="Tüm ilanlar" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tüm iş ilanları</SelectItem>
                    {mockJobs.map((job) => (
                      <SelectItem key={job.id} value={job.id}>
                        {job.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-muted-foreground">Status</label>
                <Select
                  value={statusFilter}
                  onValueChange={(v) => setStatusFilter(v as Candidate["status"] | "all")}
                >
                  <SelectTrigger className="w-full sm:w-[160px]">
                    <SelectValue placeholder="Tümü" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tümü</SelectItem>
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
                <Select
                  value={verdictFilter}
                  onValueChange={(v) => setVerdictFilter(v as Candidate["verdict"] | "all")}
                >
                  <SelectTrigger className="w-full sm:w-[180px]">
                    <SelectValue placeholder="Tümü" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tümü</SelectItem>
                    <SelectItem value="Highly Recommended">Highly Recommended</SelectItem>
                    <SelectItem value="Recommended">Recommended</SelectItem>
                    <SelectItem value="Maybe">Maybe</SelectItem>
                    <SelectItem value="Not Recommended">Not Recommended</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-1 flex-col gap-1.5 sm:min-w-[200px]">
                <label className="text-xs font-medium text-muted-foreground">Ara (isim, email, role)</label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="İsim, email veya role..."
                    className="pl-8"
                  />
                </div>
              </div>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
              <span className="font-medium text-foreground">{filteredCandidates.length}</span> aday listeleniyor
            </p>
          </div>
        </div>

        <Card className="transition-colors hover:border-primary/50">
          <CardHeader>
            <CardTitle className="text-base">Deep-Dive Candidate Table</CardTitle>
          </CardHeader>
          <CardContent>
            {selectedIds.length > 0 ? (
              <div className="mb-4 flex flex-col gap-2 rounded-lg border border-border/70 bg-muted/30 p-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm font-medium">{selectedIds.length} selected</p>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => updateSelectedStatus("Shortlisted")}
                  >
                    <Check className="h-4 w-4" />
                    Move to Shortlist
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => updateSelectedStatus("Rejected")}>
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
                    {filteredCandidates.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={9} className="py-10 text-center text-muted-foreground">
                          No candidates match this filter and search.
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredCandidates.map((candidate) => (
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
                            <div className="mt-1 flex flex-wrap gap-1">
                              {candidate.skills.map((skill) => (
                                <Badge
                                  key={`${candidate.id}-${skill}`}
                                  variant="outline"
                                  className="px-1.5 py-0 text-[10px] text-muted-foreground"
                                >
                                  {skill}
                                </Badge>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1.5">
                              <Badge className={scoreBadgeClass(candidate.score)}>
                                <Zap className="h-3.5 w-3.5" />
                                {candidate.score}
                              </Badge>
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
                              onValueChange={(value: Candidate["status"]) =>
                                updateStatus(candidate.id, value)
                              }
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
                            <Button asChild variant="outline" size="sm">
                              <Link href={`/review/${candidate.id}`}>Open Report</Link>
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
