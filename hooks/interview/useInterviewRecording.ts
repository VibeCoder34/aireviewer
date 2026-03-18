"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { InterviewError, UseInterviewRecordingOptions, UseInterviewRecordingReturn } from "@/lib/interview-types";

const RECORDING_CHUNK_INTERVAL_MS = 1200;

const SUPPORTED_MIME_TYPES = [
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm;codecs=vp9",
  "video/webm;codecs=vp8",
  "video/webm",
  "video/mp4",
];

function getSupportedMimeType(): string | undefined {
  for (const mimeType of SUPPORTED_MIME_TYPES) {
    if (MediaRecorder.isTypeSupported(mimeType)) {
      return mimeType;
    }
  }
  return undefined;
}

/**
 * Hook to manage MediaRecorder and recording upload to server
 * Handles chunk collection and finalization
 */
export function useInterviewRecording(
  options: UseInterviewRecordingOptions
): UseInterviewRecordingReturn {
  const { interviewId, enabled, stream, onError } = options;

  const [isRecording, setIsRecording] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordingChunksRef = useRef<BlobPart[]>([]);
  const isFinalizingRef = useRef(false);
  const mimeTypeRef = useRef<string>("video/webm");

  const handleRecordingError = useCallback(
    (message: string) => {
      const err: InterviewError = {
        type: "recording",
        message,
        recoverable: true,
      };
      onError(err);
    },
    [onError]
  );

  // Setup MediaRecorder when stream is available
  useEffect(() => {
    if (!enabled || !stream) return;

    // Check browser support
    if (typeof window === "undefined" || !("MediaRecorder" in window)) {
      console.warn("[useInterviewRecording] MediaRecorder not supported");
      return;
    }

    // Check if stream is active
    if (!stream.active) {
      console.warn("[useInterviewRecording] Stream is not active");
      return;
    }

    // Check if stream has active tracks
    const videoTracks = stream.getVideoTracks().filter(t => t.readyState === "live");
    const audioTracks = stream.getAudioTracks().filter(t => t.readyState === "live");
    
    if (videoTracks.length === 0 && audioTracks.length === 0) {
      console.warn("[useInterviewRecording] Stream has no live tracks");
      return;
    }

    // Delay recording start to ensure stream is fully initialized
    const startTimer = setTimeout(() => {
      try {
        let mediaRecorder: MediaRecorder;
        
        // Try with supported MIME type first
        const mimeType = getSupportedMimeType();
        
        if (mimeType) {
          try {
            mediaRecorder = new MediaRecorder(stream, { mimeType });
            mimeTypeRef.current = mimeType;
          } catch {
            // Fallback: let browser choose the format
            console.warn("[useInterviewRecording] MIME type failed, using browser default");
            mediaRecorder = new MediaRecorder(stream);
            mimeTypeRef.current = "video/webm";
          }
        } else {
          // No supported type found, let browser choose
          mediaRecorder = new MediaRecorder(stream);
          mimeTypeRef.current = "video/webm";
        }

        mediaRecorderRef.current = mediaRecorder;
        recordingChunksRef.current = [];

        mediaRecorder.addEventListener("dataavailable", (event) => {
          if (event.data && event.data.size > 0) {
            recordingChunksRef.current.push(event.data);
          }
        });

        mediaRecorder.addEventListener("error", (event) => {
          console.error("[useInterviewRecording] MediaRecorder error:", event);
        });

        mediaRecorder.start(RECORDING_CHUNK_INTERVAL_MS);
        setIsRecording(true);
        console.log("[useInterviewRecording] Recording started");
      } catch (err) {
        console.error("[useInterviewRecording] Failed to start recording:", err);
        // Recording failure is not critical - interview can continue without it
        console.warn("[useInterviewRecording] Interview will continue without recording");
      }
    }, 500); // Give stream time to stabilize

    return () => {
      clearTimeout(startTimer);
      const recorder = mediaRecorderRef.current;
      if (recorder && recorder.state !== "inactive") {
        try {
          recorder.stop();
        } catch {
          // Ignore stop errors during cleanup
        }
      }
      mediaRecorderRef.current = null;
      setIsRecording(false);
    };
  }, [enabled, stream]);

  const stopRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      try {
        recorder.stop();
      } catch {
        // Ignore stop errors
      }
    }
    setIsRecording(false);
  }, []);

  const finalizeAndUpload = useCallback(async (): Promise<string | null> => {
    if (!enabled || isFinalizingRef.current) return null;

    isFinalizingRef.current = true;

    try {
      const recorder = mediaRecorderRef.current;

      if (!recorder) {
        // No recorder means no recording was started
        return null;
      }

      let blob: Blob;

      const blobType = mimeTypeRef.current.split(";")[0]; // Remove codecs for blob type
      
      if (recorder.state === "inactive") {
        // Already stopped, use existing chunks
        setIsRecording(false);
        blob = new Blob(recordingChunksRef.current, { type: blobType });
      } else {
        // Stop and wait for final chunks
        blob = await new Promise<Blob>((resolve) => {
          recorder.addEventListener(
            "stop",
            () => {
              const completeBlob = new Blob(recordingChunksRef.current, { type: blobType });
              resolve(completeBlob);
            },
            { once: true }
          );
          recorder.stop();
        });
        setIsRecording(false);
      }

      if (blob.size === 0) {
        console.warn("[useInterviewRecording] Recording blob is empty");
        return null;
      }

      // Upload to server
      const fileExtension = blobType.includes("mp4") ? "mp4" : "webm";
      const formData = new FormData();
      formData.append("interviewId", interviewId);
      formData.append("recording", blob, `recording.${fileExtension}`);

      const response = await fetch("/api/interviews/recording", {
        method: "POST",
        body: formData,
      });

      const responseText = await response.text();

      if (!response.ok) {
        let errorData: { error?: string; details?: string } = {};
        try {
          errorData = JSON.parse(responseText) as { error?: string; details?: string };
        } catch {
          if (responseText) errorData = { details: responseText.slice(0, 200) };
        }
        console.error("[useInterviewRecording] Upload failed:", response.status, errorData);
        const errorMessage =
          errorData.details || errorData.error || `Upload failed (${response.status})`;
        handleRecordingError(errorMessage);
        return null;
      }

      let payload: { url?: string | null };
      try {
        payload = JSON.parse(responseText) as { url?: string | null };
      } catch {
        console.error("[useInterviewRecording] Invalid JSON response");
        handleRecordingError("Invalid server response");
        return null;
      }
      return payload.url ?? null;
    } catch (err) {
      console.error("[useInterviewRecording] Finalization error:", err);
      handleRecordingError("Recording finalization failed");
      return null;
    } finally {
      isFinalizingRef.current = false;
      mediaRecorderRef.current = null;
      recordingChunksRef.current = [];
    }
  }, [enabled, interviewId, handleRecordingError]);

  return {
    isRecording,
    finalizeAndUpload,
    stopRecording,
  };
}
