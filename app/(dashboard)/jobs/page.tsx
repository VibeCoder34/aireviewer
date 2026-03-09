"use client";

import { Briefcase, Copy, Plus, Search } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Textarea } from "@/components/ui/textarea";
import { jobDepartmentOptions, mockJobs } from "@/lib/mock-data";
import type { AIFocus, Job } from "@/lib/types";

const departments = ["All", ...jobDepartmentOptions];
const aiFocusOptions: AIFocus[] = ["Technical", "Behavioral", "Soft Skills"];

function toSlug(input: string) {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function buildInstructions(aiFocus: AIFocus) {
  if (aiFocus === "Technical") {
    return "Focus on technical depth, architecture choices, and implementation trade-offs.";
  }
  if (aiFocus === "Behavioral") {
    return "Focus on communication patterns, ownership, and collaboration under pressure.";
  }
  return "Focus on empathy, conflict handling, and teamwork-oriented problem solving.";
}

export default function JobsPage() {
  const [isLoading] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [department, setDepartment] = React.useState("All");
  const [jobs, setJobs] = React.useState<Job[]>(mockJobs);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [jobDepartment, setJobDepartment] = React.useState<string>(jobDepartmentOptions[0]);
  const [description, setDescription] = React.useState("");
  const [aiFocus, setAIFocus] = React.useState<AIFocus>("Technical");

  const filteredJobs = jobs.filter((job) => {
    const normalizedQuery = query.trim().toLowerCase();
    const matchesQuery =
      job.title.toLowerCase().includes(normalizedQuery) ||
      job.description.toLowerCase().includes(normalizedQuery);
    const matchesDepartment = department === "All" || job.department === department;
    return matchesQuery && matchesDepartment;
  });

  function resetCreateForm() {
    setTitle("");
    setJobDepartment(jobDepartmentOptions[0]);
    setDescription("");
    setAIFocus("Technical");
  }

  function createJob() {
    if (!title.trim() || !description.trim()) {
      toast.error("Title and description are required.");
      return;
    }

    const job: Job = {
      id: crypto.randomUUID(),
      title: title.trim(),
      department: jobDepartment,
      description: description.trim(),
      aiFocus,
      instructions: buildInstructions(aiFocus),
      status: "Draft",
      slug: toSlug(title),
    };

    setJobs((prev) => [job, ...prev]);
    setIsCreateDialogOpen(false);
    resetCreateForm();
    toast.success("New job created successfully.");
  }

  async function copyInterviewLink(jobId: string) {
    try {
      const link = `${window.location.origin}/i/${jobId}`;
      await navigator.clipboard.writeText(link);
      toast.success("Magic Link copied to clipboard.");
    } catch {
      toast.error("Unable to copy link on this browser.");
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
                resetCreateForm();
              }
            }}
          >
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4" />
                New Job
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create New Job</DialogTitle>
                <DialogDescription>
                  Define role basics and AI interview focus for this opening.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 py-2">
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

                <div className="space-y-2">
                  <label htmlFor="ai-focus" className="text-sm font-medium">
                    AI Focus
                  </label>
                  <Select value={aiFocus} onValueChange={(value) => setAIFocus(value as AIFocus)}>
                    <SelectTrigger id="ai-focus">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {aiFocusOptions.map((item) => (
                        <SelectItem key={item} value={item}>
                          {item}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={createJob}>Create Job</Button>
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
              return (
                <Card key={job.id} className="transition-colors hover:border-primary/50">
                  <CardHeader className="space-y-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <CardTitle className="flex items-center gap-2 text-base">
                          <Briefcase className="h-4 w-4 text-primary" />
                          {job.title}
                        </CardTitle>
                        <p className="mt-1 text-sm text-muted-foreground">{job.department}</p>
                      </div>
                      <Badge variant={job.status === "Live" ? "default" : "secondary"}>
                        {job.status}
                      </Badge>
                    </div>

                    <p className="line-clamp-3 text-sm text-muted-foreground">{job.description}</p>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    <div className="rounded-lg border border-border bg-muted/40 p-3">
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        AI Instructions
                      </p>
                      <p className="mt-1 text-sm text-foreground/90">{job.instructions}</p>
                    </div>

                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() => copyInterviewLink(job.id)}
                    >
                      <Copy className="h-4 w-4" />
                      Copy Magic Link
                    </Button>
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
