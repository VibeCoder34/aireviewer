"use client";

import { Mail, Send, Sparkles } from "lucide-react";
import * as React from "react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type { JobEmailTemplates } from "@/lib/types";

type TemplateKey = keyof JobEmailTemplates;
type FocusTarget = "subject" | "body";

type EmailSettingsProps = {
  value: JobEmailTemplates;
  onChange: (value: JobEmailTemplates) => void;
  jobTitle: string;
  companyName?: string;
};

const variables = ["{{candidate_name}}", "{{job_title}}", "{{company_name}}"] as const;

const templateLabels: Record<TemplateKey, string> = {
  welcome: "Welcome Email",
  completion: "Completion Email",
  statusUpdate: "Status Update Email",
};

const sampleValues = {
  "{{candidate_name}}": "Aylin Demir",
  "{{job_title}}": "Senior Frontend Engineer",
  "{{company_name}}": "Aireviewer",
} as const;

function replaceVariables(input: string, jobTitle: string, companyName: string) {
  return input
    .replaceAll("{{candidate_name}}", sampleValues["{{candidate_name}}"])
    .replaceAll("{{job_title}}", jobTitle.trim() || sampleValues["{{job_title}}"])
    .replaceAll("{{company_name}}", companyName.trim() || sampleValues["{{company_name}}"]);
}

export function EmailSettings({
  value,
  onChange,
  jobTitle,
  companyName = sampleValues["{{company_name}}"],
}: EmailSettingsProps) {
  const [activeTab, setActiveTab] = React.useState<TemplateKey>("welcome");
  const [focusTarget, setFocusTarget] = React.useState<FocusTarget>("body");

  const subjectRef = React.useRef<HTMLInputElement | null>(null);
  const bodyRef = React.useRef<HTMLTextAreaElement | null>(null);

  const activeTemplate = value[activeTab];
  const previewSubject = replaceVariables(activeTemplate.subject, jobTitle, companyName);
  const previewBody = replaceVariables(activeTemplate.body, jobTitle, companyName);

  function updateTemplate(tab: TemplateKey, partial: Partial<JobEmailTemplates[TemplateKey]>) {
    onChange({
      ...value,
      [tab]: {
        ...value[tab],
        ...partial,
      },
    });
  }

  function insertVariable(variable: string) {
    const template = value[activeTab];
    const targetRef = focusTarget === "subject" ? subjectRef.current : bodyRef.current;

    if (!targetRef) {
      const field = focusTarget === "subject" ? "subject" : "body";
      updateTemplate(activeTab, { [field]: `${template[field]}${variable}` });
      return;
    }

    const start = targetRef.selectionStart ?? targetRef.value.length;
    const end = targetRef.selectionEnd ?? start;
    const field = focusTarget === "subject" ? "subject" : "body";
    const nextValue = `${template[field].slice(0, start)}${variable}${template[field].slice(end)}`;
    updateTemplate(activeTab, { [field]: nextValue });

    requestAnimationFrame(() => {
      targetRef.focus();
      const nextCursor = start + variable.length;
      targetRef.setSelectionRange(nextCursor, nextCursor);
    });
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
      <Card className="border-border/80">
        <CardHeader className="pb-4">
          <CardTitle className="inline-flex items-center gap-2 text-base">
            <Send className="h-4 w-4 text-primary" />
            Email Automation Settings
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs
            value={activeTab}
            onValueChange={(value) => setActiveTab(value as TemplateKey)}
            className="space-y-4"
          >
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="welcome">Welcome</TabsTrigger>
              <TabsTrigger value="completion">Completion</TabsTrigger>
              <TabsTrigger value="statusUpdate">Status Update</TabsTrigger>
            </TabsList>

            {(Object.keys(templateLabels) as TemplateKey[]).map((key) => (
              <TabsContent key={key} value={key} className="mt-0 space-y-4">
                <div className="flex items-center justify-between rounded-md border border-border/80 bg-muted/20 px-3 py-2">
                  <div>
                    <p className="text-sm font-medium">{templateLabels[key]}</p>
                    <p className="text-xs text-muted-foreground">
                      Toggle automatic delivery for this template.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">
                      {value[key].enabled ? "On" : "Off"}
                    </span>
                    <Switch
                      checked={value[key].enabled}
                      onCheckedChange={(checked) => updateTemplate(key, { enabled: checked })}
                      aria-label={`Toggle ${templateLabels[key]} automation`}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Subject</label>
                  <Input
                    ref={subjectRef}
                    value={value[key].subject}
                    onFocus={() => setFocusTarget("subject")}
                    onChange={(event) => updateTemplate(key, { subject: event.target.value })}
                    placeholder="Subject line"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Body</label>
                  <Textarea
                    ref={bodyRef}
                    value={value[key].body}
                    onFocus={() => setFocusTarget("body")}
                    onChange={(event) => updateTemplate(key, { body: event.target.value })}
                    rows={10}
                    placeholder="Write a professional automated email..."
                  />
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Smart Variables
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {variables.map((variable) => (
                      <button
                        key={variable}
                        type="button"
                        onClick={() => insertVariable(variable)}
                        className="inline-flex items-center rounded-md border border-border bg-background px-2 py-1 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                      >
                        <Sparkles className="mr-1 h-3 w-3 text-primary" />
                        {variable}
                      </button>
                    ))}
                  </div>
                </div>
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>

      <Card className="border-border/80">
        <CardHeader className="pb-3">
          <CardTitle className="inline-flex items-center gap-2 text-base">
            <Mail className="h-4 w-4 text-primary" />
            Live Preview
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border border-border/80 bg-card">
            <div className="border-b border-border/80 px-4 py-3">
              <p className="text-xs text-muted-foreground">Inbox Preview</p>
              <p className="text-sm font-medium">{templateLabels[activeTab]}</p>
            </div>
            <div className="space-y-3 px-4 py-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">From: Talent Team &lt;hiring@aireviewer.ai&gt;</p>
                <Badge variant={activeTemplate.enabled ? "default" : "outline"}>
                  {activeTemplate.enabled ? "Automation On" : "Automation Off"}
                </Badge>
              </div>
              <p className="text-sm font-semibold">{previewSubject || "Subject preview"}</p>
              <div className="rounded-md border border-border/80 bg-muted/20 p-3 text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">
                {previewBody || "Email body preview"}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
