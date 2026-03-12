"use client";

import { Building2, Loader2, Mail, Mic, Palette, Save, Settings, SlidersHorizontal, Zap } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { EmailSettings } from "@/components/EmailSettings";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { JobEmailTemplates } from "@/lib/types";

type OrganizationSettings = {
  ai?: {
    voice?: "neutral" | "male" | "female";
    difficulty?: number;
    customGreeting?: string;
  };
  branding?: {
    color?: string;
  };
  notifications?: {
    emailEnabled?: boolean;
  };
  emailTemplates?: JobEmailTemplates;
};

const defaultEmailTemplates: JobEmailTemplates = {
  welcome: {
    enabled: true,
    subject: "Welcome to the interview process at {{company_name}}",
    body: "Hi {{candidate_name}},\n\nThank you for your interest in the {{job_title}} role at {{company_name}}.\n\nBest regards,\nThe Talent Team",
  },
  completion: {
    enabled: true,
    subject: "Thanks for completing your {{job_title}} interview",
    body: "Hi {{candidate_name}},\n\nThank you for completing your interview for the {{job_title}} position at {{company_name}}.\n\nBest regards,\nThe Talent Team",
  },
  statusUpdate: {
    enabled: true,
    subject: "Update on your {{job_title}} application",
    body: "Hi {{candidate_name}},\n\nWe wanted to share an update regarding your {{job_title}} application at {{company_name}}.\n\nBest regards,\nThe Talent Team",
  },
};

export default function SettingsPage() {
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSaving, setIsSaving] = React.useState(false);
  const [hasChanges, setHasChanges] = React.useState(false);

  const [voice, setVoice] = React.useState("neutral");
  const [difficulty, setDifficulty] = React.useState(6);
  const [customGreeting, setCustomGreeting] = React.useState(
    "Welcome to AIHR. I will guide you through a structured interview for this role."
  );
  const [companyName, setCompanyName] = React.useState("");
  const [emailNotifications, setEmailNotifications] = React.useState(true);
  const [brandingColor, setBrandingColor] = React.useState("#5b72ff");
  const [emailTemplates, setEmailTemplates] = React.useState<JobEmailTemplates>(defaultEmailTemplates);

  const fetchSettings = React.useCallback(async () => {
    setIsLoading(true);

    try {
      const response = await fetch("/api/settings");

      if (!response.ok) {
        throw new Error("Failed to fetch settings");
      }

      const data = (await response.json()) as {
        organizationName: string;
        settings: OrganizationSettings;
      };

      setCompanyName(data.organizationName);
      setVoice(data.settings.ai?.voice ?? "neutral");
      setDifficulty(data.settings.ai?.difficulty ?? 6);
      setCustomGreeting(
        data.settings.ai?.customGreeting ??
          "Welcome to AIHR. I will guide you through a structured interview for this role."
      );
      setBrandingColor(data.settings.branding?.color ?? "#5b72ff");
      setEmailNotifications(data.settings.notifications?.emailEnabled ?? true);

      if (data.settings.emailTemplates) {
        setEmailTemplates(data.settings.emailTemplates);
      }

      setHasChanges(false);
    } catch (error) {
      toast.error("Failed to load settings");
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void fetchSettings();
  }, [fetchSettings]);

  const handleChange = React.useCallback(() => {
    setHasChanges(true);
  }, []);

  async function handleSave() {
    setIsSaving(true);

    try {
      const response = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationName: companyName,
          settings: {
            ai: {
              voice,
              difficulty,
              customGreeting,
            },
            branding: {
              color: brandingColor,
            },
            notifications: {
              emailEnabled: emailNotifications,
            },
            emailTemplates,
          },
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to save settings");
      }

      toast.success("Settings saved successfully");
      setHasChanges(false);
    } catch (error) {
      toast.error("Failed to save settings");
      console.error(error);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <main className="w-full bg-background px-4 py-6 md:px-8 lg:px-10">
      <div className="mx-auto w-full max-w-5xl space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <Settings className="h-5 w-5 text-primary" />
            Advanced Configuration
          </h1>
          {hasChanges && (
            <Button onClick={handleSave} disabled={isSaving}>
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save Changes
            </Button>
          )}
        </div>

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
                    onValueChange={(value) => {
                      setVoice(value);
                      handleChange();
                    }}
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
                    onValueChange={(value) => {
                      setDifficulty(value[0] ?? 1);
                      handleChange();
                    }}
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
                    onChange={(event) => {
                      setCustomGreeting(event.target.value);
                      handleChange();
                    }}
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
                    onChange={(event) => {
                      setCompanyName(event.target.value);
                      handleChange();
                    }}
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
                    onCheckedChange={(checked) => {
                      setEmailNotifications(checked);
                      handleChange();
                    }}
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
                      onChange={(event) => {
                        setBrandingColor(event.target.value);
                        handleChange();
                      }}
                      className="h-10 w-14 cursor-pointer rounded-md border border-border bg-background p-1"
                    />
                    <Input value={brandingColor} readOnly className="max-w-[180px]" />
                  </div>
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
                <EmailSettings
                  value={emailTemplates}
                  onChange={(templates) => {
                    setEmailTemplates(templates);
                    handleChange();
                  }}
                  jobTitle="{{job_title}}"
                  companyName={companyName || "{{company_name}}"}
                />
              </CardContent>
            </Card>

            {hasChanges && (
              <div className="flex justify-end">
                <Button onClick={handleSave} disabled={isSaving} size="lg">
                  {isSaving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Save Configuration
                </Button>
              </div>
            )}
          </>
        ) : null}
      </div>
    </main>
  );
}
