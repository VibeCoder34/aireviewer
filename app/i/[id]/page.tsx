"use client";

import { AlertCircle, FileText, Info, Loader2, Mic, Video } from "lucide-react";
import * as React from "react";
import { useParams, useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

type Phase = "identity" | "hardware";

export default function PublicInterviewGatewayPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const [phase, setPhase] = React.useState<Phase>("identity");
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [cvName, setCvName] = React.useState("");
  const [cvFile, setCvFile] = React.useState<File | null>(null);
  const [allowVideoRecording, setAllowVideoRecording] = React.useState(false);

  const [isTokenChecking, setIsTokenChecking] = React.useState(true);
  const [tokenError, setTokenError] = React.useState<string | null>(null);
  const [jobTitle, setJobTitle] = React.useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [interviewId, setInterviewId] = React.useState<string | null>(null);

  const [cameraReady, setCameraReady] = React.useState(false);
  const [microphoneReady, setMicrophoneReady] = React.useState(false);
  const [hardwareError, setHardwareError] = React.useState<string | null>(null);
  const [volumeLevel, setVolumeLevel] = React.useState(0);

  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const audioContextRef = React.useRef<AudioContext | null>(null);
  const animationFrameRef = React.useRef<number | null>(null);

  const canContinue =
    Boolean(fullName.trim()) && Boolean(email.trim()) && Boolean(cvFile) && !isSubmitting && !isTokenChecking && !tokenError;

  const setupHardwarePreview = React.useCallback(async () => {
    setHardwareError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }

      setCameraReady(stream.getVideoTracks().length > 0);
      setMicrophoneReady(stream.getAudioTracks().length > 0);

      const audioContext = new AudioContext();
      audioContextRef.current = audioContext;
      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);
      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      const updateLevel = () => {
        analyser.getByteTimeDomainData(dataArray);
        let sumSquares = 0;
        for (let i = 0; i < dataArray.length; i += 1) {
          const normalized = (dataArray[i] - 128) / 128;
          sumSquares += normalized * normalized;
        }
        const rms = Math.sqrt(sumSquares / dataArray.length);
        setVolumeLevel(Math.min(100, Math.round(rms * 300)));
        animationFrameRef.current = window.requestAnimationFrame(updateLevel);
      };

      updateLevel();
    } catch {
      setCameraReady(false);
      setMicrophoneReady(false);
      setHardwareError(
        "We could not access your camera or microphone. Please check browser permissions and try again.",
      );
    }
  }, []);

  const teardownHardwarePreview = React.useCallback(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (audioContextRef.current) {
      void audioContextRef.current.close();
      audioContextRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setVolumeLevel(0);
  }, []);

  React.useEffect(() => {
    async function validateToken() {
      setIsTokenChecking(true);
      setTokenError(null);

      try {
        const response = await fetch("/api/interviews/gateway-init", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ magicToken: params.id }),
        });

        if (!response.ok) {
          const payload = (await response.json().catch(() => ({}))) as { error?: string };
          setTokenError(payload.error ?? "This interview link is invalid or has expired.");
          setJobTitle(null);
          return;
        }

        const data = (await response.json()) as { jobTitle: string | null };
        setJobTitle(data.jobTitle ?? null);
      } catch {
        setTokenError("We could not verify this interview link. Please try again in a moment.");
      } finally {
        setIsTokenChecking(false);
      }
    }

    void validateToken();
  }, [params.id]);

  React.useEffect(() => {
    if (phase === "hardware") {
      void setupHardwarePreview();
    }
    return () => teardownHardwarePreview();
  }, [phase, setupHardwarePreview, teardownHardwarePreview]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-b from-background via-background to-muted/40 px-4 py-10">
      <Card className="w-full max-w-3xl border-border/80 shadow-xl">
        {phase === "identity" ? (
          <>
            <CardHeader className="space-y-3 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                <FileText className="h-6 w-6 text-primary" />
              </div>
              <CardTitle className="text-2xl">Start Your AI Interview</CardTitle>
              <CardDescription className="mx-auto max-w-xl text-sm">
                Confirm your details and upload your CV to begin. This process helps us personalize
                your interview experience.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {isTokenChecking ? (
                <div className="flex items-center justify-center gap-2 rounded-md border border-border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Verifying your interview link...
                </div>
              ) : null}

              {tokenError ? (
                <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  <AlertCircle className="mt-0.5 h-4 w-4" />
                  <div>
                    <p className="font-medium">We could not start this interview.</p>
                    <p className="text-xs opacity-90">{tokenError}</p>
                  </div>
                </div>
              ) : null}

              {jobTitle ? (
                <p className="text-xs text-muted-foreground">
                  You are interviewing for: <span className="font-medium text-foreground">{jobTitle}</span>
                </p>
              ) : null}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label htmlFor="full-name" className="text-sm font-medium">
                    Full Name
                  </label>
                  <Input
                    id="full-name"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    placeholder="Jane Doe"
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="email" className="text-sm font-medium">
                    Email
                  </label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="jane@example.com"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="cv-upload" className="text-sm font-medium">
                  Upload CV (PDF)
                </label>
                <div className="rounded-lg border border-dashed border-border bg-muted/40 p-5">
                  <Input
                    id="cv-upload"
                    type="file"
                    accept="application/pdf"
                    onChange={(event) => {
                      const file = event.target.files?.[0] ?? null;
                      setCvFile(file);
                      setCvName(file?.name ?? "");
                    }}
                    className="cursor-pointer"
                  />
                  <p className="mt-2 text-xs text-muted-foreground">
                    {cvName ? `Selected file: ${cvName}` : "PDF only. Max size 10MB."}
                  </p>
                </div>
              </div>

              {submitError ? (
                <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  <AlertCircle className="mt-0.5 h-4 w-4" />
                  <span>{submitError}</span>
                </div>
              ) : null}

              <div className="flex items-start justify-between gap-3 rounded-lg border border-border bg-muted/30 p-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium">
                      Allow video recording for recruiter review
                    </p>
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:bg-muted"
                            aria-label="Recording information"
                          >
                            <Info className="h-3.5 w-3.5" />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent className="max-w-xs">
                          Recording helps recruiters better evaluate your communication skills. You
                          can still proceed without recording.
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                </div>
                <Switch
                  checked={allowVideoRecording}
                  onCheckedChange={setAllowVideoRecording}
                  aria-label="Allow interview recording"
                />
              </div>

              <Button
                className="w-full"
                disabled={!canContinue}
                onClick={async () => {
                  if (!cvFile) return;

                  setSubmitError(null);
                  setIsSubmitting(true);

                  if (cvFile.type !== "application/pdf") {
                    setSubmitError("Please upload a PDF file.");
                    setIsSubmitting(false);
                    return;
                  }

                  const maxBytes = 10 * 1024 * 1024;
                  if (cvFile.size > maxBytes) {
                    setSubmitError("Your CV is larger than 10MB. Please upload a smaller file.");
                    setIsSubmitting(false);
                    return;
                  }

                  try {
                    const formData = new FormData();
                    formData.append("magicToken", params.id);
                    formData.append("fullName", fullName.trim());
                    formData.append("email", email.trim());
                    formData.append("allowVideoRecording", allowVideoRecording ? "1" : "0");
                    formData.append("resume", cvFile);

                    const response = await fetch("/api/interviews/onboard", {
                      method: "POST",
                      body: formData,
                    });

                    if (!response.ok) {
                      const payload = (await response.json().catch(() => ({}))) as { error?: string };
                      setSubmitError(payload.error ?? "We could not start your interview. Please try again.");
                      return;
                    }

                    const payload = (await response.json()) as { interviewId: string; candidateId: string };
                    setInterviewId(payload.interviewId);
                    setPhase("hardware");
                  } catch {
                    setSubmitError("Something went wrong while starting your interview. Please try again.");
                  } finally {
                    setIsSubmitting(false);
                  }
                }}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Preparing your interview...
                  </>
                ) : (
                  "Continue"
                )}
              </Button>
            </CardContent>
          </>
        ) : (
          <>
            <CardHeader className="space-y-3">
              <CardTitle className="text-2xl">System Check</CardTitle>
              <CardDescription>
                Ensure your camera and microphone are ready before starting your interview.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
                <div className="overflow-hidden rounded-lg border border-border bg-black/95">
                  <video
                    ref={videoRef}
                    autoPlay
                    muted
                    playsInline
                    className="aspect-video w-full object-cover"
                  />
                </div>

                <div className="space-y-4 rounded-lg border border-border bg-muted/30 p-4">
                  <div className="space-y-2">
                    <p className="flex items-center gap-2 text-sm font-medium">
                      <Video className="h-4 w-4 text-primary" />
                      Camera
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {cameraReady ? "Camera is active." : "Waiting for camera access..."}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <p className="flex items-center gap-2 text-sm font-medium">
                      <Mic className="h-4 w-4 text-primary" />
                      Microphone
                    </p>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full bg-primary transition-all"
                        style={{ width: `${volumeLevel}%` }}
                      />
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {microphoneReady ? "Microphone is active." : "Waiting for microphone access..."}
                    </p>
                  </div>
                </div>
              </div>

              {hardwareError ? (
                <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {hardwareError}
                </p>
              ) : null}

              <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
                <Button variant="outline" onClick={() => setPhase("identity")}>
                  Back
                </Button>
                <Button
                  disabled={!cameraReady || !microphoneReady || !interviewId}
                  onClick={() => {
                    if (!interviewId) return;
                    router.push(
                      `/i/${params.id}/start?recording=${allowVideoRecording ? "1" : "0"}&session=${interviewId}`,
                    );
                  }}
                >
                  Start AI Interview
                </Button>
              </div>
            </CardContent>
          </>
        )}
      </Card>
    </main>
  );
}
