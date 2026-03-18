"use client";

import * as React from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";

import {
  useInterviewRealtime,
  useMediaStream,
  useInterviewRecording,
} from "@/hooks/interview";
import {
  InterviewHeader,
  InterviewTranscript,
  InterviewControls,
  CandidateVideo,
  AIAvatar,
} from "@/components/interview";
import type { InterviewError, TranscriptEntry } from "@/lib/interview-types";

/**
 * Interview Room Controller
 * Orchestrates all interview hooks and components while maintaining clean separation of concerns
 */
export default function ActiveInterviewRoomPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();

  // Extract session info from URL
  const recordingConsent = searchParams.get("recording") === "1";
  const interviewSessionId = searchParams.get("session") ?? params.id;

  // Local state
  const [isEndingInterview, setIsEndingInterview] = React.useState(false);
  const [transcript, setTranscript] = React.useState<TranscriptEntry[]>([]);
  const [error, setError] = React.useState<InterviewError | null>(null);
  const [branding, setBranding] = React.useState<{
    companyName: string;
    logoUrl: string | null;
    primaryColor: string;
    secondaryColor: string;
    tagline?: string;
  } | null>(null);

  // Refs for cleanup and audio forwarding
  const isEndingRef = React.useRef(false);
  isEndingRef.current = isEndingInterview;
  
  // Ref to hold sendAudioChunk function (avoids hook ordering issues)
  const sendAudioChunkRef = React.useRef<((pcmBase64: string) => void) | null>(null);

  // Fetch org branding for white-label candidate experience
  React.useEffect(() => {
    if (!interviewSessionId) return;
    const url = `/api/branding/public?interview_id=${encodeURIComponent(interviewSessionId)}`;
    fetch(url)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { branding?: typeof branding }) => {
        if (data?.branding) setBranding(data.branding);
      })
      .catch(() => {});
  }, [interviewSessionId]);

  // Error handler
  const handleError = React.useCallback((err: InterviewError) => {
    console.error(`[Interview Error] ${err.type}:`, err.message);
    setError(err);
    
    if (!err.recoverable) {
      toast.error(err.message);
    }
  }, []);

  // Transcript update handler
  const handleTranscriptUpdate = React.useCallback((entry: TranscriptEntry) => {
    setTranscript((prev) => [...prev, entry]);
  }, []);

  // Realtime WebSocket hook (must be before useMediaStream to get sendAudioChunk)
  const {
    connectionStatus,
    conversationState,
    currentText,
    lastCandidateText,
    sendAudioChunk,
    disconnect: disconnectRealtime,
  } = useInterviewRealtime({
    interviewId: interviewSessionId,
    enabled: !isEndingInterview,
    onTranscriptUpdate: handleTranscriptUpdate,
    onError: handleError,
  });

  // Keep ref updated with latest sendAudioChunk
  React.useEffect(() => {
    sendAudioChunkRef.current = sendAudioChunk;
  }, [sendAudioChunk]);

  // Media stream hook
  const {
    stream,
    micLevel,
    micEnabled,
    cameraEnabled,
    setMicEnabled,
    setCameraEnabled,
    videoRef,
    error: mediaError,
  } = useMediaStream({
    enabled: !isEndingInterview,
    onAudioChunk: (pcmBase64) => {
      // Forward audio to realtime hook via ref
      sendAudioChunkRef.current?.(pcmBase64);
    },
    onSpeechStateChange: () => {
      // VAD state changes are handled by the server VAD in realtime hook
    },
    onError: handleError,
  });

  // Recording hook
  const {
    isRecording,
    finalizeAndUpload,
  } = useInterviewRecording({
    interviewId: interviewSessionId,
    enabled: recordingConsent && !isEndingInterview,
    stream,
    onError: handleError,
  });

  // End interview handler
  const endInterview = React.useCallback(async () => {
    if (isEndingRef.current) return;
    setIsEndingInterview(true);

    try {
      // Disconnect realtime connection
      disconnectRealtime();

      // Finalize and upload recording
      const uploadedUrl = await finalizeAndUpload();
      
      if (recordingConsent) {
        if (uploadedUrl) {
          toast.success("Interview recording uploaded successfully.");
        } else {
          toast.error("Recording was enabled, but no video was captured.");
        }
      }

      // Save transcript
      if (transcript.length > 0) {
        try {
          await fetch("/api/interviews/transcript", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              interviewId: interviewSessionId,
              transcript,
            }),
          });
        } catch {
          console.warn("[Interview] Failed to save transcript");
        }
      }

      // Mark interview as complete
      try {
        await fetch("/api/interviews/complete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            interviewId: interviewSessionId,
          }),
        });
      } catch {
        console.warn("[Interview] Failed to mark interview as complete");
      }
    } catch (err) {
      console.error("[Interview] End interview error:", err);
      toast.error("An error occurred while ending the interview.");
    } finally {
      // Stop all media tracks
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
      
      // Navigate to review page
      router.push(`/review/${interviewSessionId}`);
    }
  }, [
    disconnectRealtime,
    finalizeAndUpload,
    recordingConsent,
    transcript,
    interviewSessionId,
    stream,
    router,
  ]);

  // Toggle handlers
  const handleToggleMic = React.useCallback(() => {
    setMicEnabled(!micEnabled);
  }, [micEnabled, setMicEnabled]);

  const handleToggleCamera = React.useCallback(() => {
    setCameraEnabled(!cameraEnabled);
  }, [cameraEnabled, setCameraEnabled]);

  // Set media error if exists
  React.useEffect(() => {
    if (mediaError) {
      setError(mediaError);
    }
  }, [mediaError]);

  const primary = branding?.primaryColor ?? "#5b72ff";
  const secondary = branding?.secondaryColor ?? "#1e293b";

  return (
    <main
      className="relative min-h-screen overflow-hidden bg-[#06080f] text-white"
      style={
        {
          "--brand-primary": primary,
          "--brand-secondary": secondary,
        } as React.CSSProperties
      }
    >
      {/* Background Gradients (use brand colors when available) */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.18]"
        style={{
          background: `radial-gradient(circle at top, ${primary}, transparent 58%)`,
        }}
      />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.12]"
        style={{
          background: `radial-gradient(circle at bottom, ${secondary}, transparent 48%)`,
        }}
      />

      <div className="relative z-10 flex min-h-screen flex-col">
        {/* Header with optional org branding (logo, company name, colors) */}
        <InterviewHeader
          connectionStatus={connectionStatus}
          micLevel={micLevel}
          error={error}
          branding={branding}
        />

        {/* Main Content */}
        <section className="relative flex flex-1 items-center justify-center px-4 pb-64 pt-4 md:px-8">
          <div className="grid w-full max-w-5xl gap-4 lg:grid-cols-2">
            {/* Candidate Video */}
            <CandidateVideo
              videoRef={videoRef}
              cameraEnabled={cameraEnabled}
              isRecording={isRecording}
            />

            {/* AI Avatar */}
            <AIAvatar conversationState={conversationState} />
          </div>

          {/* Transcript */}
          <InterviewTranscript
            currentAIText={currentText}
            lastCandidateText={lastCandidateText}
          />
        </section>

        {/* Controls */}
        <InterviewControls
          micEnabled={micEnabled}
          cameraEnabled={cameraEnabled}
          isEnding={isEndingInterview}
          onToggleMic={handleToggleMic}
          onToggleCamera={handleToggleCamera}
          onEndInterview={endInterview}
        />
      </div>
    </main>
  );
}
