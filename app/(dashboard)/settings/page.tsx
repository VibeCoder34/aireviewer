"use client";

import { Building2, Mail, Mic, Palette, Settings, SlidersHorizontal, Zap } from "lucide-react";
import * as React from "react";

import { EmailSettings } from "@/components/EmailSettings";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { buildJobEmailTemplates } from "@/lib/mock-data";
import type { JobEmailTemplates } from "@/lib/types";

export default function SettingsPage() {
  const [isLoading] = React.useState(false);
  const [voice, setVoice] = React.useState("neutral");
  const [difficulty, setDifficulty] = React.useState(6);
  const [customGreeting, setCustomGreeting] = React.useState(
    "Welcome to AIHR. I will guide you through a structured interview for this role.",
  );
  const [companyName, setCompanyName] = React.useState("AIHR Recruiting Inc.");
  const [emailNotifications, setEmailNotifications] = React.useState(true);
  const [brandingColor, setBrandingColor] = React.useState("#5b72ff");
  const [defaultJobTitle, setDefaultJobTitle] = React.useState("Senior Frontend Engineer");
  const [emailTemplates, setEmailTemplates] = React.useState<JobEmailTemplates>(
    buildJobEmailTemplates("Senior Frontend Engineer"),
  );

  return (
    <main className="w-full bg-background px-4 py-6 md:px-8 lg:px-10">
      <div className="mx-auto w-full max-w-5xl space-y-6">
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <Settings className="h-5 w-5 text-primary" />
          Advanced Configuration
        </h1>

        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-60 w-full" />
            <Skeleton className="h-52 w-full" />
          </div>
        ) : null}

        {!isLoading ? (
          <>
            <Card className="transition-colors hover:border-primary/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Zap className="h-4 w-4 text-primary" />
                  AI Interviewer Customization
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-3">
                  <p className="flex items-center gap-2 text-sm font-medium">
                    <Mic className="h-4 w-4 text-primary" />
                    Interviewer Voice
                  </p>
                  <RadioGroup
                    value={voice}
                    onValueChange={setVoice}
                    className="grid gap-3 sm:grid-cols-3"
                  >
                    {[
                      { label: "Male", value: "male" },
                      { label: "Female", value: "female" },
                      { label: "Neutral", value: "neutral" },
                    ].map((item) => (
                      <label
                        key={item.value}
                        className="flex cursor-pointer items-center gap-2 rounded-md border border-border p-3 text-sm"
                      >
                        <RadioGroupItem value={item.value} id={`voice-${item.value}`} />
                        {item.label}
                      </label>
                    ))}
                  </RadioGroup>
                </div>

                <div className="space-y-3">
                  <p className="flex items-center gap-2 text-sm font-medium">
                    <SlidersHorizontal className="h-4 w-4 text-primary" />
                    Interview Difficulty ({difficulty}/10)
                  </p>
                  <Slider
                    min={1}
                    max={10}
                    step={1}
                    value={[difficulty]}
                    onValueChange={(value) => setDifficulty(value[0] ?? 1)}
                    aria-label="Interview difficulty"
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="custom-greeting" className="text-sm font-medium">
                    Custom Greeting
                  </label>
                  <Textarea
                    id="custom-greeting"
                    value={customGreeting}
                    onChange={(event) => setCustomGreeting(event.target.value)}
                    className="min-h-28"
                  />
                </div>
              </CardContent>
            </Card>

            <Card className="transition-colors hover:border-primary/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Building2 className="h-4 w-4 text-primary" />
                  Organization Settings
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-2">
                  <label htmlFor="company-name" className="text-sm font-medium">
                    Company Name
                  </label>
                  <Input
                    id="company-name"
                    value={companyName}
                    onChange={(event) => setCompanyName(event.target.value)}
                  />
                </div>

                <div className="flex items-center justify-between rounded-md border border-border p-3">
                  <div>
                    <p className="flex items-center gap-2 text-sm font-medium">
                      <Mail className="h-4 w-4 text-primary" />
                      HR Email Notifications
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Receive alerts for completions and flagged candidates.
                    </p>
                  </div>
                  <Switch
                    checked={emailNotifications}
                    onCheckedChange={setEmailNotifications}
                    aria-label="Toggle HR email notifications"
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="branding-color" className="flex items-center gap-2 text-sm font-medium">
                    <Palette className="h-4 w-4 text-primary" />
                    Branding Color
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      id="branding-color"
                      type="color"
                      value={brandingColor}
                      onChange={(event) => setBrandingColor(event.target.value)}
                      className="h-10 w-14 cursor-pointer rounded-md border border-border bg-background p-1"
                    />
                    <Input value={brandingColor} readOnly className="max-w-[180px]" />
                  </div>
                </div>

                <div className="flex justify-end">
                  <Button>Save Configuration</Button>
                </div>
              </CardContent>
            </Card>

            <Card className="transition-colors hover:border-primary/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Mail className="h-4 w-4 text-primary" />
                  Email Automation Settings
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <label htmlFor="default-email-job-title" className="text-sm font-medium">
                    Default Job Title for Preview
                  </label>
                  <Input
                    id="default-email-job-title"
                    value={defaultJobTitle}
                    onChange={(event) => setDefaultJobTitle(event.target.value)}
                    placeholder="Senior Frontend Engineer"
                  />
                </div>

                <EmailSettings
                  value={emailTemplates}
                  onChange={setEmailTemplates}
                  jobTitle={defaultJobTitle || "{{job_title}}"}
                  companyName={companyName}
                />
              </CardContent>
            </Card>
          </>
        ) : null}
      </div>
    </main>
  );
}
