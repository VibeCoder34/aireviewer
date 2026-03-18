"use client";

import { Loader2, UserPlus } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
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
import { JOB_STATUS } from "@/lib/constants";

type Job = { id: string; title: string; status: string };

type AddCandidateDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  jobs: Job[];
  onSuccess?: () => void;
};

export function AddCandidateDialog({
  open,
  onOpenChange,
  jobs,
  onSuccess,
}: AddCandidateDialogProps) {
  const [jobId, setJobId] = React.useState("");
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [source, setSource] = React.useState("Manual Entry");
  const [submitting, setSubmitting] = React.useState(false);

  const liveJobs = React.useMemo(
    () => jobs.filter((j) => j.status === JOB_STATUS.LIVE),
    [jobs],
  );

  const reset = () => {
    setJobId("");
    setName("");
    setEmail("");
    setPhone("");
    setSource("Manual Entry");
  };

  const handleOpenChange = (next: boolean) => {
    if (!next) reset();
    onOpenChange(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const full_name = name.trim();
    const emailTrim = email.trim().toLowerCase();
    if (!jobId || !full_name || !emailTrim) {
      toast.error("Job, name, and email are required.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrim)) {
      toast.error("Please enter a valid email.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/candidates/bulk-upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobId,
          candidates: [
            {
              full_name,
              email: emailTrim,
              phone: phone.trim(),
              source: source.trim() || "Manual Entry",
            },
          ],
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; imported?: number };
      if (!res.ok) {
        toast.error(data.error ?? "Failed to add candidate");
        return;
      }
      toast.success("Candidate added successfully.");
      onSuccess?.();
      handleOpenChange(false);
    } catch (e) {
      toast.error("Something went wrong.");
      console.error(e);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-primary" />
            Add candidate
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          <div className="space-y-2">
            <label className="text-sm font-medium">Job</label>
            <Select value={jobId} onValueChange={setJobId} required>
              <SelectTrigger>
                <SelectValue placeholder="Select job" />
              </SelectTrigger>
              <SelectContent>
                {liveJobs.length === 0 ? (
                  <SelectItem value="__none__" disabled>
                    No Live jobs
                  </SelectItem>
                ) : (
                  liveJobs.map((job) => (
                    <SelectItem key={job.id} value={job.id}>
                      {job.title}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Name</label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full name"
              required
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Email</label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="email@example.com"
              required
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Phone (optional)</label>
            <Input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+1 234 567 8900"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Source (optional)</label>
            <Input
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="e.g. LinkedIn, Referral"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting || liveJobs.length === 0}>
              {submitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Adding…
                </>
              ) : (
                "Add candidate"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
