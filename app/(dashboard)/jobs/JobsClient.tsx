 "use client";

import {
  Briefcase,
  Check,
  Copy,
  Eye,
  Layers,
  Network,
  Pencil,
  Play,
  Plus,
  Search,
  Settings,
  Trash2,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { createJob, updateJobStatus, updateJob, deleteJob } from "./actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type { Persona, SeniorityFocus } from "@/lib/types";

const jobDepartmentOptions = ["Engineering", "Product", "People", "Data", "Sales"] as const;
const departments = ["All", ...jobDepartmentOptions];
const personaOptions: Persona[] = ["Professional", "Stress-Tester", "Friendly"];

const seniorityOptions: Array<{
  value: SeniorityFocus;
  label: string;
  description: string;
  icon: typeof Layers;
  behaviorHint: string;
}> = [
  {
    value: "Foundational",
    label: "Foundational",
    description: "",
    icon: Layers,
    behaviorHint:
      "In Foundational mode, AI will focus on fundamentals, definitions, and straightforward implementation questions.",
  },
  {
    value: "Professional",
    label: "Professional",
    description: "",
    icon: Settings,
    behaviorHint:
      "In Professional mode, AI will probe for real-world scenarios, trade-offs, and how the candidate applies best practices.",
  },
  {
    value: "Architectural",
    label: "Architectural",
    description: "",
    icon: Network,
    behaviorHint:
      "In Architectural mode, AI will challenge the candidate on system bottlenecks, design patterns, and scalability.",
  },
  {
    value: "Strategic",
    label: "Strategic",
    description: "",
    icon: TrendingUp,
    behaviorHint:
      "In Strategic mode, AI will assess leadership thinking, prioritization, and impact on business outcomes.",
  },
];

export type JobsClientJob = {
  id: string;
  title: string;
  description: string;
  department: string;
  status: "Live" | "Draft" | "Archived";
  seniorityFocus: SeniorityFocus;
  persona: Persona;
  skills: string[];
  mustAskQuestions: string[];
  metrics: {
    views: number;
    started: number;
    completed: number;
  };
  magic_link_token: string | null;
};

type JobsClientProps = {
  initialJobs: JobsClientJob[];
};

export function JobsClient({ initialJobs }: JobsClientProps) {
  const [isLoading, setIsLoading] = React.useState(false);
  const [editingJobId, setEditingJobId] = React.useState<string | null>(null);
  const [query, setQuery] = React.useState("");
  const [department, setDepartment] = React.useState("All");
  const [jobs, setJobs] = React.useState<JobsClientJob[]>(initialJobs);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [jobDepartment, setJobDepartment] = React.useState<string>(jobDepartmentOptions[0]);
  const [description, setDescription] = React.useState("");
  const [seniorityFocus, setSeniorityFocus] = React.useState<SeniorityFocus>("Professional");
  const [persona, setPersona] = React.useState<Persona>("Professional");
  const [skillInput, setSkillInput] = React.useState("");
  const [skills, setSkills] = React.useState<string[]>([]);
  const [mustAskQuestions, setMustAskQuestions] = React.useState<string[]>([""]);

  const filteredJobs = jobs.filter((job) => {
    const normalizedQuery = query.trim().toLowerCase();
    const matchesQuery =
      job.title.toLowerCase().includes(normalizedQuery) ||
      job.description.toLowerCase().includes(normalizedQuery);
    const matchesDepartment = department === "All" || job.department === department;
    return matchesQuery && matchesDepartment;
  });

  function resetForm() {
    setTitle("");
    setJobDepartment(jobDepartmentOptions[0]);
    setDescription("");
    setSeniorityFocus("Professional");
    setPersona("Professional");
    setSkillInput("");
    setSkills([]);
    setMustAskQuestions([""]);
  }

  function addSkill() {
    const normalized = skillInput.trim();
    if (!normalized) return;

    const alreadyExists = skills.some((skill) => skill.toLowerCase() === normalized.toLowerCase());
    if (alreadyExists) {
      toast.error("This skill is already added.");
      return;
    }

    setSkills((prev) => [...prev, normalized]);
    setSkillInput("");
  }

  function removeSkill(skillToRemove: string) {
    setSkills((prev) => prev.filter((skill) => skill !== skillToRemove));
  }

  function updateQuestion(index: number, value: string) {
    setMustAskQuestions((prev) => prev.map((question, idx) => (idx === index ? value : question)));
  }

  function addQuestion() {
    setMustAskQuestions((prev) => [...prev, ""]);
  }

  function removeQuestion(index: number) {
    setMustAskQuestions((prev) => prev.filter((_, idx) => idx !== index));
  }

  function getStatusBadgeVariant(status: JobsClientJob["status"]) {
    if (status === "Live") return "default";
    if (status === "Archived") return "outline";
    return "secondary";
  }

  async function handleStatusChange(jobId: string, status: JobsClientJob["status"]) {
    setIsLoading(true);

    try {
      await updateJobStatus(jobId, status);
      setJobs((prev) =>
        prev.map((job) => (job.id === jobId ? { ...job, status } : job)),
      );
      toast.success(status === "Live" ? "Job set to Active." : "Job archived.");
    } catch (error) {
      console.error(error);
      toast.error("Failed to update job status. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  async function handleCreateJob() {
    if (!title.trim() || !description.trim()) {
      toast.error("Title and description are required.");
      return;
    }

    setIsLoading(true);

    try {
      if (editingJobId) {
        await updateJob(editingJobId, {
          title: title.trim(),
          description: description.trim(),
          department: jobDepartment,
          seniorityFocus,
          persona,
          skills,
          mustAskQuestions: mustAskQuestions.map((question) => question.trim()).filter(Boolean),
        });

        setJobs((prev) =>
          prev.map((job) =>
            job.id === editingJobId
              ? {
                  ...job,
                  title: title.trim(),
                  description: description.trim(),
                  department: jobDepartment,
                  seniorityFocus,
                  persona,
                  skills,
                  mustAskQuestions: mustAskQuestions.map((q) => q.trim()).filter(Boolean),
                }
              : job,
          ),
        );

        toast.success("Job updated successfully.");
      } else {
        const newJob = await createJob({
          title: title.trim(),
          description: description.trim(),
          department: jobDepartment,
          status: "Live",
          seniorityFocus,
          persona,
          skills,
          mustAskQuestions: mustAskQuestions.map((question) => question.trim()).filter(Boolean),
        });

        setJobs((prev) => [newJob, ...prev]);
        toast.success("New job created successfully.");
      }

      setIsCreateDialogOpen(false);
      setEditingJobId(null);
      resetForm();
    } catch (error) {
      console.error(error);
      toast.error("Failed to create job. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  async function copyInterviewLink(job: JobsClientJob) {
    const token = job.magic_link_token;
    if (!token) {
      toast.error("Magic Link is not ready for this job yet.");
      return;
    }

    try {
      const link = `${window.location.origin}/i/${token}`;
      await navigator.clipboard.writeText(link);
      toast.success("Magic Link copied to clipboard.");
    } catch {
      toast.error("Unable to copy link on this browser.");
    }
  }

  function viewCandidates(jobId: string) {
    console.log("Routing to candidates...", jobId);
    toast.message("Routing to candidates...");
  }

  function openCreateDialog() {
    setEditingJobId(null);
    resetForm();
    setIsCreateDialogOpen(true);
  }

  function openEditDialog(job: JobsClientJob) {
    setEditingJobId(job.id);
    setTitle(job.title);
    setJobDepartment(job.department);
    setDescription(job.description);
    setSeniorityFocus(job.seniorityFocus);
    setPersona(job.persona);
    setSkills(job.skills ?? []);
    setMustAskQuestions(job.mustAskQuestions?.length ? job.mustAskQuestions : [""]);
    setIsCreateDialogOpen(true);
  }

  async function handleDeleteJob(jobId: string) {
    setIsLoading(true);

    try {
      await deleteJob(jobId);
      setJobs((prev) => prev.filter((job) => job.id !== jobId));
      toast.success("Job deleted successfully.");
    } catch (error) {
      console.error(error);
      toast.error("Failed to delete job. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="w-full bg-background px-4 py-6 md:px-8 lg:px-10">
      <div className="mx-auto w-full max-w-7xl space-y-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative w-full sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search jobs..."
                className="pl-9"
              />
            </div>
            <Select value={department} onValueChange={setDepartment}>
              <SelectTrigger className="w-full sm:w-[220px]">
                <SelectValue placeholder="Filter by Department" />
              </SelectTrigger>
              <SelectContent>
                {departments.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Dialog
            open={isCreateDialogOpen}
            onOpenChange={(open) => {
              setIsCreateDialogOpen(open);
              if (!open) {
                setEditingJobId(null);
                resetForm();
              }
            }}
          >
            <DialogTrigger asChild>
              <Button onClick={openCreateDialog}>
                <Plus className="h-4 w-4" />
                New Job
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>{editingJobId ? "Edit Job" : "Create New Job"}</DialogTitle>
                <DialogDescription>
                  Configure role details, AI persona, and interview specifics.
                </DialogDescription>
              </DialogHeader>

              <Tabs defaultValue="basics" className="py-2">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="basics">Basics</TabsTrigger>
                  <TabsTrigger value="persona">Interview Logic</TabsTrigger>
                  <TabsTrigger value="specifics">Specifics</TabsTrigger>
                </TabsList>

                <TabsContent value="basics">
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label htmlFor="job-title" className="text-sm font-medium">
                        Title
                      </label>
                      <Input
                        id="job-title"
                        value={title}
                        onChange={(event) => setTitle(event.target.value)}
                        placeholder="Senior Backend Engineer"
                      />
                    </div>

                    <div className="space-y-2">
                      <label htmlFor="job-department" className="text-sm font-medium">
                        Department
                      </label>
                      <Select value={jobDepartment} onValueChange={setJobDepartment}>
                        <SelectTrigger id="job-department">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {jobDepartmentOptions.map((item) => (
                            <SelectItem key={item} value={item}>
                              {item}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <label htmlFor="job-description" className="text-sm font-medium">
                        Description
                      </label>
                      <Textarea
                        id="job-description"
                        value={description}
                        onChange={(event) => setDescription(event.target.value)}
                        placeholder="Describe responsibilities, expectations, and outcomes."
                        rows={4}
                      />
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="persona">
                  <div className="space-y-4">
                    <div className="space-y-3">
                      <p className="text-sm font-medium">Evaluation Seniority</p>
                      <p className="text-xs text-muted-foreground">
                        Set the difficulty & depth of the interview. This drives how the AI probes and
                        scores the candidate.
                      </p>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {seniorityOptions.map((opt) => {
                          const Icon = opt.icon;
                          const isSelected = seniorityFocus === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => setSeniorityFocus(opt.value)}
                              className={`flex flex-col items-start gap-1.5 rounded-lg border px-3 py-3 text-left transition-colors sm:gap-2 sm:px-4 sm:py-3 ${
                                isSelected
                                  ? "border-primary bg-primary/10 text-foreground"
                                  : "border-border bg-muted/20 text-muted-foreground hover:border-primary/50 hover:bg-muted/40"
                              }`}
                            >
                              <Icon className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden />
                              <span className="text-xs font-medium sm:text-sm">{opt.label}</span>
                              <span className="line-clamp-2 text-[10px] leading-tight sm:text-xs">
                                {opt.description}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      <div className="rounded-md border border-border/80 bg-muted/30 px-3 py-2">
                        <p className="text-xs font-medium text-muted-foreground">AI Behavior</p>
                        <p className="mt-0.5 text-xs text-foreground">
                          {seniorityOptions.find((o) => o.value === seniorityFocus)?.behaviorHint}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label htmlFor="persona" className="text-sm font-medium">
                        Interview Persona
                      </label>
                      <Select value={persona} onValueChange={(value) => setPersona(value as Persona)}>
                        <SelectTrigger id="persona">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {personaOptions.map((item) => (
                            <SelectItem key={item} value={item}>
                              {item}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="specifics">
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label htmlFor="skill-input" className="text-sm font-medium">
                        Skills
                      </label>
                      <div className="flex gap-2">
                        <Input
                          id="skill-input"
                          value={skillInput}
                          onChange={(event) => setSkillInput(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === ",") {
                              event.preventDefault();
                              addSkill();
                            }
                          }}
                          placeholder="Type skill and press Enter"
                        />
                        <Button type="button" variant="outline" onClick={addSkill}>
                          Add
                        </Button>
                      </div>
                      {skills.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {skills.map((skill) => (
                            <Badge
                              key={skill}
                              variant="secondary"
                              className="flex items-center gap-1 pl-2 pr-1"
                            >
                              {skill}
                              <button
                                type="button"
                                className="rounded p-0.5 hover:bg-background/80"
                                onClick={() => removeSkill(skill)}
                                aria-label={`Remove ${skill}`}
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </Badge>
                          ))}
                        </div>
                      ) : null}
                    </div>

                    <div className="space-y-2">
                      <label className="text-sm font-medium">Must-Ask Questions</label>
                      <div className="space-y-2">
                        {mustAskQuestions.map((question, index) => (
                          <div key={index} className="flex items-center gap-2">
                            <Input
                              value={question}
                              onChange={(event) => updateQuestion(index, event.target.value)}
                              placeholder={`Question ${index + 1}`}
                            />
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => removeQuestion(index)}
                              disabled={mustAskQuestions.length === 1}
                              aria-label={`Remove question ${index + 1}`}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        ))}
                      </div>
                      <Button type="button" variant="outline" onClick={addQuestion}>
                        Add question
                      </Button>
                    </div>
                  </div>
                </TabsContent>
              </Tabs>

              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setIsCreateDialogOpen(false)}
                  disabled={isLoading}
                >
                  Cancel
                </Button>
                <Button onClick={handleCreateJob} disabled={isLoading}>
                  {isLoading
                    ? editingJobId
                      ? "Saving..."
                      : "Creating..."
                    : editingJobId
                      ? "Save Changes"
                      : "Create Job"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <Skeleton key={idx} className="h-56 w-full" />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredJobs.map((job) => {
              const startedRate =
                job.metrics.views > 0 ? Math.round((job.metrics.started / job.metrics.views) * 100) : 0;
              const completedRate =
                job.metrics.started > 0
                  ? Math.round((job.metrics.completed / job.metrics.started) * 100)
                  : 0;

              return (
                <Card key={job.id} className="transition-colors hover:border-primary/50">
                  <CardHeader className="space-y-4 pb-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <CardTitle className="flex items-center gap-2 text-base">
                          <Briefcase className="h-4 w-4 text-primary" />
                          {job.title}
                        </CardTitle>
                        <p className="mt-1 text-sm text-muted-foreground">{job.department}</p>
                      </div>
                      <Badge variant={getStatusBadgeVariant(job.status)}>
                        {job.status === "Live" ? "Active" : job.status}
                      </Badge>
                    </div>

                    <p className="line-clamp-2 text-sm text-muted-foreground">{job.description}</p>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    <div className="rounded-lg border border-border bg-muted/30 p-3">
                      <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Funnel
                      </p>
                      <div className="grid grid-cols-3 gap-3">
                        <div className="rounded-md border border-border bg-background p-2">
                          <p className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Eye className="h-3.5 w-3.5" />
                            Views
                          </p>
                          <p className="mt-1 text-lg font-semibold">{job.metrics.views}</p>
                        </div>
                        <div className="rounded-md border border-border bg-background p-2">
                          <p className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Play className="h-3.5 w-3.5" />
                            Started
                          </p>
                          <p className="mt-1 text-lg font-semibold">{job.metrics.started}</p>
                          <p className="text-[11px] text-muted-foreground">{startedRate}% of views</p>
                        </div>
                        <div className="rounded-md border border-border bg-background p-2">
                          <p className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Check className="h-3.5 w-3.5" />
                            Completed
                          </p>
                          <p className="mt-1 text-lg font-semibold">{job.metrics.completed}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {completedRate}% of started
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Badge variant="outline">{job.persona}</Badge>
                      <Badge variant="outline">{job.seniorityFocus}</Badge>
                    </div>

                    <div className="space-y-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full"
                        onClick={() => copyInterviewLink(job)}
                      >
                        <Copy className="h-4 w-4" />
                        Copy Magic Link
                      </Button>
                      <div className="grid grid-cols-3 gap-2">
                        <Button variant="outline" size="sm" onClick={() => viewCandidates(job.id)}>
                          <Users className="h-4 w-4" />
                          Candidates
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => openEditDialog(job)}>
                          <Pencil className="h-4 w-4" />
                          Edit
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="outline" size="sm" className="text-destructive hover:text-destructive">
                              <Trash2 className="h-4 w-4" />
                              Delete
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete Job</AlertDialogTitle>
                              <AlertDialogDescription>
                                Are you sure you want to delete &quot;{job.title}&quot;? This action cannot be undone and will also remove all associated candidates and interviews.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => handleDeleteJob(job.id)}
                                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                              >
                                Delete
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </div>

                    <Select
                      value={job.status}
                      onValueChange={(value) =>
                        handleStatusChange(job.id, value as JobsClientJob["status"])
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Set status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Live">Active</SelectItem>
                        <SelectItem value="Archived">Archive</SelectItem>
                      </SelectContent>
                    </Select>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}

