"use client";

import {
  ArrowUpDown,
  Briefcase,
  Check,
  ChevronDown,
  Clock,
  Download,
  FileSpreadsheet,
  Filter,
  Loader2,
  Mail,
  Search,
  Trash2,
  UserPlus,
  Users,
  Video,
  X,
  Zap,
} from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { toast } from "sonner";

import {
  AddCandidateDialog,
} from "@/components/candidates/AddCandidateDialog";
import { BulkUploadModal } from "@/components/candidates/BulkUploadModal";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import {
  CANDIDATE_STATUS,
  CANDIDATE_STATUS_LIST,
  INTERVIEW_VERDICT_LIST,
  VERDICT_NOT_EVALUATED,
  INTERVIEW_VERDICT,
} from "@/lib/constants";
import { cn } from "@/lib/utils";

type Candidate = {
  id: string;
  jobId: string;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  source: string;
  sentiment: string;
  completionRate: number;
  evaluatedAt: string;
  score: number | null;
  verdict: string | null;
  status: string;
  interviewDuration: string | null;
  interviewId: string | null;
  hasRecording: boolean;
};

type Job = {
  id: string;
  title: string;
  status: string;
};

type SortKey = "score" | "date";
type SortDirection = "asc" | "desc";

const candidateStatuses = CANDIDATE_STATUS_LIST;
const verdictOptions = ["Awaiting", VERDICT_NOT_EVALUATED, ...INTERVIEW_VERDICT_LIST];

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

function pipelineStatusBadgeClass(status: string): string {
  switch (status) {
    case CANDIDATE_STATUS.APPLIED:
      return "border-muted-foreground/40 bg-muted text-muted-foreground";
    case CANDIDATE_STATUS.INVITED:
      return "border-sky-500/40 bg-sky-500/10 text-sky-700";
    case CANDIDATE_STATUS.IN_PROGRESS:
      return "border-amber-500/40 bg-amber-500/10 text-amber-700";
    case CANDIDATE_STATUS.COMPLETED:
      return "border-emerald-500/40 bg-emerald-500/10 text-emerald-700";
    case CANDIDATE_STATUS.REJECTED:
      return "border-rose-500/40 bg-rose-500/10 text-rose-700";
    default:
      return "border-muted-foreground/40 bg-muted text-muted-foreground";
  }
}

function verdictClass(verdict: string) {
  if (verdict === INTERVIEW_VERDICT.HIGHLY_RECOMMENDED) {
    return "border-emerald-500/40 bg-emerald-500/10 text-emerald-700";
  }
  if (verdict === INTERVIEW_VERDICT.RECOMMENDED) {
    return "border-sky-500/40 bg-sky-500/10 text-sky-700";
  }
  if (verdict === INTERVIEW_VERDICT.MAYBE) {
    return "border-amber-500/40 bg-amber-500/10 text-amber-700";
  }
  return "border-rose-500/40 bg-rose-500/10 text-rose-700";
}

function VerdictBadge({ verdict }: { verdict: string | null }) {
  if (verdict == null) {
    return (
      <span className="text-muted-foreground text-sm">Awaiting</span>
    );
  }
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
  const [videoModalOpen, setVideoModalOpen] = React.useState(false);
  const [videoLoading, setVideoLoading] = React.useState(false);
  const [videoUrl, setVideoUrl] = React.useState<string | null>(null);
  const [videoCandidate, setVideoCandidate] = React.useState<Candidate | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [addCandidateOpen, setAddCandidateOpen] = React.useState(false);
  const [bulkUploadOpen, setBulkUploadOpen] = React.useState(false);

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

  async function openVideoModal(candidate: Candidate) {
    if (!candidate.interviewId) {
      toast.error("No interview found for this candidate");
      return;
    }

    setVideoCandidate(candidate);
    setVideoModalOpen(true);
    setVideoLoading(true);
    setVideoUrl(null);

    try {
      const response = await fetch("/api/interviews/media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ interviewId: candidate.interviewId }),
      });

      if (!response.ok) {
        throw new Error("Failed to load video");
      }

      const data = (await response.json()) as { recordingUrl: string | null };

      if (!data.recordingUrl) {
        toast.error("Recording not available");
        setVideoModalOpen(false);
        return;
      }

      setVideoUrl(data.recordingUrl);
    } catch (error) {
      toast.error("Failed to load recording");
      console.error(error);
      setVideoModalOpen(false);
    } finally {
      setVideoLoading(false);
    }
  }

  function closeVideoModal() {
    setVideoModalOpen(false);
    setVideoUrl(null);
    setVideoCandidate(null);
  }

  function exportSelectedToCsv() {
    const selectedSet = new Set(selectedIds);
    const exportRows = candidates.filter((candidate) => selectedSet.has(candidate.id));
    if (exportRows.length === 0) return;

    const header = [
      "Name",
      "Email",
      "Phone",
      "Role",
      "Source",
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
          csvCell(candidate.phone ?? "—"),
          csvCell(candidate.role),
          csvCell(candidate.source),
          csvCell(candidate.score ?? "—"),
          csvCell(candidate.verdict ?? "Awaiting"),
          csvCell(candidate.status),
          csvCell(candidate.interviewDuration ?? "—"),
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

  async function deleteSelectedCandidates() {
    if (selectedIds.length === 0) return;

    setIsDeleting(true);

    try {
      const response = await fetch("/api/candidates", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ candidateIds: selectedIds }),
      });

      if (!response.ok) {
        throw new Error("Failed to delete candidates");
      }

      const selectedSet = new Set(selectedIds);
      setCandidates((prev) => prev.filter((candidate) => !selectedSet.has(candidate.id)));

      toast.success(`${selectedIds.length} candidate${selectedIds.length > 1 ? "s" : ""} deleted`);
      setSelectedIds([]);
      setDeleteDialogOpen(false);
    } catch (error) {
      toast.error("Failed to delete candidates");
      console.error(error);
    } finally {
      setIsDeleting(false);
    }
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
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-base">Candidate Pipeline</CardTitle>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm">
                  <UserPlus className="mr-2 h-4 w-4" />
                  Add Candidate
                  <ChevronDown className="ml-2 h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuItem onClick={() => setAddCandidateOpen(true)}>
                  <UserPlus className="mr-2 h-4 w-4" />
                  Manual Entry
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setBulkUploadOpen(true)}>
                  <FileSpreadsheet className="mr-2 h-4 w-4" />
                  Bulk Upload (CSV/Excel)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </CardHeader>
          <CardContent>
            {selectedIds.length > 0 ? (
              <div className="mb-4 flex flex-col gap-2 rounded-lg border border-border/70 bg-muted/30 p-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm font-medium">{selectedIds.length} selected</p>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void updateSelectedStatus(CANDIDATE_STATUS.INVITED)}
                    disabled={isUpdating}
                  >
                    {isUpdating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
                    Mark as Invited
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void updateSelectedStatus(CANDIDATE_STATUS.REJECTED)}
                    disabled={isUpdating}
                  >
                    <X className="h-4 w-4" />
                    Reject Selected
                  </Button>
                  <Button variant="outline" size="sm" onClick={exportSelectedToCsv}>
                    <Download className="h-4 w-4" />
                    Export to CSV
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setDeleteDialogOpen(true)}
                    disabled={isDeleting}
                    className="text-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete Selected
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
                      <TableHead>Phone</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Source</TableHead>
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
                          Added
                          <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground" />
                        </Button>
                      </TableHead>
                      <TableHead>Recording</TableHead>
                      <TableHead className="text-right">Report</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {candidates.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={12} className="py-10 text-center text-muted-foreground">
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
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <span className="text-muted-foreground text-sm">
                              {candidate.phone || "—"}
                            </span>
                          </TableCell>
                          <TableCell>
                            <p className="text-sm font-medium">{candidate.role}</p>
                          </TableCell>
                          <TableCell>
                            <span className="text-muted-foreground text-sm">{candidate.source}</span>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1.5">
                              {candidate.score != null ? (
                                <Badge className={scoreBadgeClass(candidate.score)}>
                                  <Zap className="h-3.5 w-3.5" />
                                  {candidate.score}
                                </Badge>
                              ) : (
                                <span className="text-muted-foreground text-sm">—</span>
                              )}
                              {candidate.status === CANDIDATE_STATUS.COMPLETED && (
                                <Badge variant={sentimentVariant(candidate.sentiment)}>
                                  {candidate.sentiment}
                                </Badge>
                              )}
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
                              <SelectTrigger
                                className={cn("w-[140px] border", pipelineStatusBadgeClass(candidate.status))}
                              >
                                <SelectValue placeholder="Status" />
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
                            {candidate.interviewDuration != null ? (
                              <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                                <Clock className="h-3.5 w-3.5" />
                                {candidate.interviewDuration}
                              </span>
                            ) : (
                              <span className="text-muted-foreground text-sm">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-muted-foreground">{candidate.evaluatedAt}</TableCell>
                          <TableCell>
                            {candidate.status === CANDIDATE_STATUS.COMPLETED ? (
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={!candidate.hasRecording || !candidate.interviewId}
                                onClick={() => void openVideoModal(candidate)}
                              >
                                <Video className="h-4 w-4" />
                                {candidate.hasRecording ? "Watch" : "N/A"}
                              </Button>
                            ) : (
                              <span className="text-muted-foreground text-sm">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            {candidate.interviewId ? (
                              <Button asChild variant="outline" size="sm">
                                <Link href={`/review/${candidate.interviewId}`}>
                                  Open Report
                                </Link>
                              </Button>
                            ) : (
                              <span className="text-muted-foreground text-sm">—</span>
                            )}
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

      <Dialog open={videoModalOpen} onOpenChange={(open) => !open && closeVideoModal()}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Video className="h-5 w-5 text-primary" />
              Interview Recording
              {videoCandidate && (
                <span className="text-muted-foreground font-normal">
                  — {videoCandidate.name}
                </span>
              )}
            </DialogTitle>
          </DialogHeader>
          <div className="mt-4">
            {videoLoading ? (
              <div className="flex aspect-video items-center justify-center rounded-lg border border-border bg-muted/30">
                <div className="flex flex-col items-center gap-3">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  <p className="text-sm text-muted-foreground">Loading recording...</p>
                </div>
              </div>
            ) : videoUrl ? (
              <video
                controls
                autoPlay
                src={videoUrl}
                className="aspect-video w-full rounded-lg border border-border bg-black"
              />
            ) : (
              <div className="flex aspect-video items-center justify-center rounded-lg border border-border bg-muted/30">
                <p className="text-sm text-muted-foreground">Recording not available</p>
              </div>
            )}
          </div>
          {videoCandidate && (
            <div className="mt-4 flex items-center justify-between rounded-lg border border-border/80 bg-muted/20 p-3">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-muted text-xs font-semibold">
                  {videoCandidate.name
                    .split(" ")
                    .slice(0, 2)
                    .map((chunk) => chunk[0])
                    .join("")}
                </div>
                <div>
                  <p className="text-sm font-medium">{videoCandidate.name}</p>
                  <p className="text-xs text-muted-foreground">{videoCandidate.role}</p>
                </div>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link href={`/review/${videoCandidate.interviewId}`}>
                  View Full Report
                </Link>
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AddCandidateDialog
        open={addCandidateOpen}
        onOpenChange={setAddCandidateOpen}
        jobs={jobs}
        onSuccess={fetchCandidates}
      />
      <BulkUploadModal
        open={bulkUploadOpen}
        onOpenChange={setBulkUploadOpen}
        liveJobs={jobs}
        onSuccess={() => void fetchCandidates()}
      />
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Candidates</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete {selectedIds.length} candidate{selectedIds.length > 1 ? "s" : ""}? 
              This action cannot be undone and will also remove all associated interviews and recordings.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={deleteSelectedCandidates}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                <>
                  <Trash2 className="h-4 w-4" />
                  Delete
                </>
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
