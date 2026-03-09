"use client";

import { CheckCircle2, Copy, Link as LinkIcon, Sparkles } from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";

export function HRJobForm() {
  const [intensity, setIntensity] = React.useState(55);
  const [jobTitle, setJobTitle] = React.useState("");
  const [jobDescription, setJobDescription] = React.useState("");
  const [shareableLink, setShareableLink] = React.useState("");
  const [copied, setCopied] = React.useState(false);

  const canGenerate = jobTitle.trim().length > 0 && jobDescription.trim().length > 0;

  function handleGenerate() {
    const slug = jobTitle
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    setShareableLink(
      `https://aihr.example/interview/${slug || "new-role"}?intensity=${intensity}`,
    );
    setCopied(false);
  }

  async function handleCopy() {
    if (!shareableLink) return;

    try {
      await navigator.clipboard.writeText(shareableLink);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <Card className="w-full max-w-[600px] border-border/90 shadow-lg">
        <CardHeader>
          <CardTitle className="text-2xl">Create Interview</CardTitle>
          <CardDescription>
            Define the role and generate a secure, shareable interview link.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <label htmlFor="job-title" className="text-sm font-medium">
              Job Title
            </label>
            <Input
              id="job-title"
              value={jobTitle}
              onChange={(event) => setJobTitle(event.target.value)}
              placeholder="Senior Product Manager"
              autoComplete="off"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="job-description" className="text-sm font-medium">
              Job Description
            </label>
            <Textarea
              id="job-description"
              value={jobDescription}
              onChange={(event) => setJobDescription(event.target.value)}
              placeholder="Paste the role scope, required skills, and hiring goals..."
              className="min-h-32"
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label htmlFor="interview-intensity" className="text-sm font-medium">
                Interview Intensity
              </label>
              <span className="text-sm text-muted-foreground">{intensity}/100</span>
            </div>
            <Slider
              id="interview-intensity"
              value={[intensity]}
              onValueChange={(values) => setIntensity(values[0] ?? 0)}
              min={0}
              max={100}
              step={1}
              aria-label="Interview intensity"
            />
          </div>

          <Button type="button" onClick={handleGenerate} disabled={!canGenerate} className="w-full">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Generate
          </Button>

          {shareableLink ? (
            <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
              <div className="mb-3 flex items-center gap-2">
                <LinkIcon className="h-4 w-4 text-primary" aria-hidden="true" />
                <p className="text-sm font-semibold">Shareable Link</p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <p className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm break-all">
                  {shareableLink}
                </p>
                <Button type="button" variant="secondary" onClick={handleCopy} className="sm:shrink-0">
                  {copied ? (
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Copy className="h-4 w-4" aria-hidden="true" />
                  )}
                  {copied ? "Copied" : "Copy"}
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </section>
  );
}
