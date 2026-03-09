"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  Bot,
  Mic,
  MicOff,
  PhoneOff,
  Sparkles,
  Video,
  VideoOff,
} from "lucide-react";
import * as React from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { uploadInterviewRecording } from "@/lib/interview-recording-store";

type ConversationState = "ai-speaking" | "candidate-speaking" | "thinking";

const waveBars = [14, 20, 28, 34, 40, 36, 30, 24, 18, 12];

const prompts = [
  "Tell me about a complex project where you had to make a difficult trade-off.",
  "How do you handle conflicting priorities when deadlines are tight?",
  "Describe a time you improved a process that impacted team performance.",
];

function VoiceWaveform({ state }: { state: ConversationState }) {
  const isThinking = state === "thinking";
  const isAISpeaking = state === "ai-speaking";
  const isCandidateSpeaking = state === "candidate-speaking";

  return (
    <div className="relative flex h-20 items-end justify-center gap-1.5 rounded-2xl border border-white/10 bg-black/35 px-5 py-4 backdrop-blur-md">
      <AnimatePresence>
        {isThinking ? (
          <motion.div
            key="thinking-shimmer"
            className="pointer-events-none absolute inset-0 rounded-2xl"
            style={{
              background:
                "linear-gradient(110deg, transparent 20%, color-mix(in oklab, var(--primary) 25%, transparent) 50%, transparent 80%)",
            }}
            initial={{ x: "-120%", opacity: 0.2 }}
            animate={{ x: "120%", opacity: 0.45 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.6, repeat: Number.POSITIVE_INFINITY, ease: "linear" }}
          />
        ) : null}
      </AnimatePresence>

      {waveBars.map((baseHeight, index) => (
        <motion.div
          key={index}
          className="w-1.5 rounded-full bg-primary"
          style={{
            boxShadow: "0 0 18px color-mix(in oklab, var(--primary) 45%, transparent)",
          }}
          animate={
            isAISpeaking
              ? { height: [baseHeight, baseHeight + 18, baseHeight], opacity: [0.65, 1, 0.65] }
              : isCandidateSpeaking
                ? { height: [baseHeight - 3, baseHeight + 8, baseHeight - 3], opacity: [0.4, 0.8, 0.4] }
                : { height: 8, opacity: 0.35 }
          }
          transition={{
            duration: isAISpeaking ? 0.65 : isCandidateSpeaking ? 0.9 : 0.45,
            delay: index * 0.05,
            repeat: Number.POSITIVE_INFINITY,
            ease: "easeInOut",
          }}
        />
      ))}
    </div>
  );
}

export default function ActiveInterviewRoomPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [micEnabled, setMicEnabled] = React.useState(true);
  const [cameraEnabled, setCameraEnabled] = React.useState(true);
  const [, setPromptCursor] = React.useState(0);
  const [questionText, setQuestionText] = React.useState(prompts[0]);
  const [conversationState, setConversationState] = React.useState<ConversationState>("ai-speaking");
  const [isRecording, setIsRecording] = React.useState(false);
  const [isEndingInterview, setIsEndingInterview] = React.useState(false);

  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const mediaRecorderRef = React.useRef<MediaRecorder | null>(null);
  const recordingChunksRef = React.useRef<BlobPart[]>([]);
  const recordingConsent = searchParams.get("recording") === "1";
  const interviewSessionId = searchParams.get("session") ?? params.id;

  React.useEffect(() => {
    const interval = window.setInterval(() => {
      setConversationState((prev) => {
        if (prev === "ai-speaking") {
          return "candidate-speaking";
        }
        if (prev === "candidate-speaking") {
          return "thinking";
        }
        return "ai-speaking";
      });
    }, 4600);
    return () => window.clearInterval(interval);
  }, []);

  React.useEffect(() => {
    if (conversationState === "ai-speaking") {
      setPromptCursor((prev) => {
        const next = (prev + 1) % prompts.length;
        setQuestionText(prompts[next]);
        return next;
      });
    }
  }, [conversationState]);

  React.useEffect(() => {
    async function setupCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });
        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }

        if (recordingConsent && typeof window !== "undefined" && "MediaRecorder" in window) {
          const mediaRecorder = new MediaRecorder(stream);
          mediaRecorderRef.current = mediaRecorder;
          recordingChunksRef.current = [];

          mediaRecorder.addEventListener("dataavailable", (event) => {
            if (event.data && event.data.size > 0) {
              recordingChunksRef.current.push(event.data);
            }
          });

          mediaRecorder.start(1200);
          setIsRecording(true);
        }
      } catch {
        // Keep UI functional even if media permissions are denied.
      }
    }

    void setupCamera();

    return () => {
      const recorder = mediaRecorderRef.current;
      if (recorder && recorder.state !== "inactive") {
        recorder.stop();
      }
      mediaRecorderRef.current = null;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, [recordingConsent]);

  React.useEffect(() => {
    if (!streamRef.current) return;
    streamRef.current.getVideoTracks().forEach((track) => {
      track.enabled = cameraEnabled;
    });
  }, [cameraEnabled]);

  React.useEffect(() => {
    if (!streamRef.current) return;
    streamRef.current.getAudioTracks().forEach((track) => {
      track.enabled = micEnabled;
    });
  }, [micEnabled]);

  async function finalizeRecording(): Promise<string | null> {
    if (!recordingConsent) return null;
    const recorder = mediaRecorderRef.current;
    if (!recorder) return null;

    if (recorder.state === "inactive") {
      setIsRecording(false);
      const inactiveBlob = new Blob(recordingChunksRef.current, { type: "video/webm" });
      if (inactiveBlob.size === 0) return null;
      const uploaded = await uploadInterviewRecording({
        interviewId: interviewSessionId,
        blob: inactiveBlob,
      });
      return uploaded.url;
    }

    const blob = await new Promise<Blob>((resolve) => {
      recorder.addEventListener(
        "stop",
        () => {
          const completeBlob = new Blob(recordingChunksRef.current, { type: "video/webm" });
          resolve(completeBlob);
        },
        { once: true },
      );
      recorder.stop();
    });

    setIsRecording(false);
    if (blob.size === 0) return null;
    const uploaded = await uploadInterviewRecording({
      interviewId: interviewSessionId,
      blob,
    });
    return uploaded.url;
  }

  async function endInterview() {
    if (isEndingInterview) return;
    setIsEndingInterview(true);

    try {
      const uploadedUrl = await finalizeRecording();
      if (recordingConsent) {
        if (uploadedUrl) {
          toast.success("Interview recording uploaded successfully.");
        } else {
          toast.error("Recording was enabled, but no video was captured.");
        }
      }
    } catch {
      toast.error("Recording upload failed. Interview summary is still available.");
    } finally {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
      router.push(`/review/${interviewSessionId}`);
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#06080f] text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(99,102,241,0.18),transparent_58%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_bottom,rgba(14,165,233,0.12),transparent_48%)]" />

      <div className="relative z-10 flex min-h-screen flex-col">
        <header className="flex items-center px-5 py-4 md:px-8">
          <p className="text-sm font-medium tracking-wide text-white/75">AI Interview Session</p>
        </header>

        <section className="relative flex flex-1 items-center justify-center px-4 pb-64 pt-4 md:px-8">
          <div className="grid w-full max-w-5xl gap-4 lg:grid-cols-2">
            <Card
              className="relative overflow-hidden rounded-3xl border border-white/15 bg-black/70 p-0"
              style={{
                boxShadow:
                  "0 0 0 1px color-mix(in oklab, var(--primary) 25%, transparent), 0 0 42px color-mix(in oklab, var(--primary) 30%, transparent)",
              }}
            >
              {isRecording ? (
                <div className="absolute left-4 top-4 z-20 inline-flex items-center gap-1.5 rounded-full border border-red-400/30 bg-red-500/20 px-2.5 py-1 text-xs font-semibold text-red-100">
                  <motion.span
                    className="h-2 w-2 rounded-full bg-red-400"
                    animate={{ opacity: [1, 0.25, 1] }}
                    transition={{ duration: 1, repeat: Number.POSITIVE_INFINITY }}
                  />
                  REC
                </div>
              ) : null}
              <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3 text-sm text-white/80">
                <Video className="h-4 w-4 text-primary" />
                You
              </div>
              {cameraEnabled ? (
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className="aspect-video w-full object-cover"
                />
              ) : (
                <div className="flex aspect-video w-full items-center justify-center bg-black/75">
                  <div className="flex flex-col items-center gap-2 text-white/70">
                    <VideoOff className="h-8 w-8" />
                    <p className="text-sm">Camera is off</p>
                  </div>
                </div>
              )}
            </Card>

            <Card className="relative overflow-hidden rounded-3xl border border-white/15 bg-black/65 p-0">
              <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3 text-sm text-white/80">
                <Bot className="h-4 w-4 text-primary" />
                AI Reviewer
              </div>
              <div className="flex aspect-video w-full flex-col items-center justify-center gap-6 px-6">
                <motion.div
                  className="flex h-24 w-24 items-center justify-center rounded-full border border-primary/30 bg-primary/10"
                  animate={
                    conversationState === "ai-speaking"
                      ? { scale: [1, 1.08, 1] }
                      : conversationState === "thinking"
                        ? { scale: [1, 1.03, 1] }
                        : { scale: 1 }
                  }
                  transition={{
                    duration: 1.2,
                    repeat: Number.POSITIVE_INFINITY,
                    ease: "easeInOut",
                  }}
                  style={{
                    boxShadow: "0 0 30px color-mix(in oklab, var(--primary) 35%, transparent)",
                  }}
                >
                  <Sparkles className="h-8 w-8 text-primary" />
                </motion.div>

                <div className="w-full max-w-sm">
                  <VoiceWaveform state={conversationState} />
                </div>

                <AnimatePresence mode="wait">
                  {conversationState === "candidate-speaking" ? (
                    <motion.p
                      key="listening"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      className="rounded-full border border-primary/30 bg-primary/15 px-3 py-1 text-xs font-medium text-primary-foreground"
                    >
                      Listening...
                    </motion.p>
                  ) : conversationState === "thinking" ? (
                    <motion.p
                      key="thinking"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-white/90"
                    >
                      Thinking...
                    </motion.p>
                  ) : (
                    <motion.p
                      key="speaking"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      className="rounded-full border border-emerald-300/25 bg-emerald-300/10 px-3 py-1 text-xs font-medium text-emerald-100"
                    >
                      Speaking...
                    </motion.p>
                  )}
                </AnimatePresence>
              </div>
            </Card>
          </div>

          <div className="pointer-events-none absolute bottom-28 left-1/2 z-20 w-[min(96vw,860px)] -translate-x-1/2 px-4 md:bottom-32">
            <Card className="border-white/15 bg-black/40 p-5 text-center shadow-xl backdrop-blur-md md:p-6">
              <p className="text-sm uppercase tracking-wide text-white/60">Live Subtitles</p>
              <p className="mt-2 text-xl font-medium leading-snug text-white md:text-2xl">
                {questionText}
              </p>
            </Card>
          </div>
        </section>

        <footer className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-black/70 px-4 py-4 backdrop-blur-xl">
          <div className="mx-auto flex w-full max-w-3xl items-center justify-center gap-3">
            <Button
              variant="outline"
              className="border-white/20 bg-white/5 text-white hover:bg-white/10"
              onClick={() => setMicEnabled((prev) => !prev)}
            >
              {micEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
              {micEnabled ? "Mute" : "Unmute"}
            </Button>
            <Button
              variant="outline"
              className="border-white/20 bg-white/5 text-white hover:bg-white/10"
              onClick={() => setCameraEnabled((prev) => !prev)}
            >
              {cameraEnabled ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
              {cameraEnabled ? "Camera On" : "Camera Off"}
            </Button>
            <Button variant="destructive" className="min-w-44" onClick={endInterview} disabled={isEndingInterview}>
              <PhoneOff className="h-4 w-4" />
              {isEndingInterview ? "Ending..." : "End Interview"}
            </Button>
          </div>
        </footer>
      </div>
    </main>
  );
}
