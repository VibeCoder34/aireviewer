"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { InterviewError, UseMediaStreamOptions, UseMediaStreamReturn } from "@/lib/interview-types";

const MIC_SAMPLE_RATE = 24000;
const VAD_THRESHOLD = 0.025;
const VAD_SPEAK_DEBOUNCE_MS = 150;
const VAD_SILENT_DEBOUNCE_MS = 350;
const MIC_LEVEL_UPDATE_INTERVAL_MS = 100;

/**
 * Hook to manage microphone/camera streams, VAD, and audio processing
 * Handles media permissions, track enabling/disabling, and PCM audio extraction
 */
export function useMediaStream(options: UseMediaStreamOptions): UseMediaStreamReturn {
  const { enabled, onAudioChunk, onSpeechStateChange, onError } = options;

  const [stream, setStream] = useState<MediaStream | null>(null);
  const [micLevel, setMicLevel] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [hasPermission, setHasPermission] = useState(false);
  const [error, setError] = useState<InterviewError | null>(null);
  const [micEnabled, setMicEnabled] = useState(true);
  const [cameraEnabled, setCameraEnabled] = useState(true);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const micSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const vadAnalyserRef = useRef<AnalyserNode | null>(null);
  const lastSpeechStateRef = useRef<"silent" | "speaking">("silent");
  const vadLastChangeRef = useRef<number>(performance.now());
  const micLevelUpdateRef = useRef<number>(0);
  const pcmBufferRef = useRef<Int16Array>(new Int16Array(2048));
  
  // Use refs for callbacks to avoid dependency issues
  const onAudioChunkRef = useRef(onAudioChunk);
  const onSpeechStateChangeRef = useRef(onSpeechStateChange);
  const onErrorRef = useRef(onError);
  
  // Keep refs updated
  useEffect(() => {
    onAudioChunkRef.current = onAudioChunk;
  }, [onAudioChunk]);
  
  useEffect(() => {
    onSpeechStateChangeRef.current = onSpeechStateChange;
  }, [onSpeechStateChange]);
  
  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  const handleMediaError = useCallback(
    (message: string) => {
      const err: InterviewError = {
        type: "media",
        message,
        recoverable: true,
      };
      setError(err);
      onErrorRef.current(err);
    },
    []
  );

  // Setup media stream - only depends on `enabled`
  useEffect(() => {
    if (!enabled) return;

    let isMounted = true;
    console.log("[useMediaStream] Setting up media stream...");

    async function setupMedia() {
      try {
        console.log("[useMediaStream] Requesting media permissions...");
        const mediaStream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });

        if (!isMounted) {
          mediaStream.getTracks().forEach((track) => track.stop());
          return;
        }

        console.log("[useMediaStream] Media stream obtained:", {
          videoTracks: mediaStream.getVideoTracks().length,
          audioTracks: mediaStream.getAudioTracks().length,
        });

        streamRef.current = mediaStream;
        setStream(mediaStream);
        setHasPermission(true);

        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
        }

        // Setup audio processing
        try {
          console.log("[useMediaStream] Setting up AudioContext...");
          const audioContext = new AudioContext({ sampleRate: MIC_SAMPLE_RATE });
          audioContextRef.current = audioContext;
          
          console.log("[useMediaStream] AudioContext state:", audioContext.state);

          if (audioContext.state === "suspended") {
            console.log("[useMediaStream] Resuming suspended AudioContext...");
            await audioContext.resume();
            console.log("[useMediaStream] AudioContext resumed:", audioContext.state);
          }

          const source = audioContext.createMediaStreamSource(mediaStream);
          micSourceRef.current = source;

          const processor = audioContext.createScriptProcessor(2048, 1, 1);
          processorRef.current = processor;

          const vadAnalyser = audioContext.createAnalyser();
          vadAnalyser.fftSize = 1024;
          vadAnalyserRef.current = vadAnalyser;

          source.connect(vadAnalyser);
          source.connect(processor);

          // Silent gain node to prevent feedback
          const silentGain = audioContext.createGain();
          silentGain.gain.value = 0;
          silentGain.connect(audioContext.destination);
          processor.connect(silentGain);

          console.log("[useMediaStream] Audio processing pipeline connected");

          processor.onaudioprocess = (event) => {
            const channelData = event.inputBuffer.getChannelData(0);
            const pcmBuffer = pcmBufferRef.current;

            // Convert Float32 to Int16 PCM
            for (let i = 0; i < channelData.length; i++) {
              const sample = Math.max(-1, Math.min(1, channelData[i]));
              pcmBuffer[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
            }

            // Convert to base64 and send via ref
            const audioBase64 = btoa(
              String.fromCharCode.apply(
                null,
                Array.from(new Uint8Array(pcmBuffer.buffer)) as number[]
              )
            );
            onAudioChunkRef.current(audioBase64);

            // VAD processing
            if (vadAnalyserRef.current) {
              const dataArray = new Uint8Array(vadAnalyserRef.current.frequencyBinCount);
              vadAnalyserRef.current.getByteTimeDomainData(dataArray);

              let sumSquares = 0;
              for (let i = 0; i < dataArray.length; i++) {
                const normalized = (dataArray[i] - 128) / 128;
                sumSquares += normalized * normalized;
              }
              const rms = Math.sqrt(sumSquares / dataArray.length);

              // Throttled mic level update
              const now = performance.now();
              if (now - micLevelUpdateRef.current > MIC_LEVEL_UPDATE_INTERVAL_MS) {
                micLevelUpdateRef.current = now;
                setMicLevel(Math.min(1, rms * 10));
              }

              // Speech state detection
              const speaking = rms > VAD_THRESHOLD;
              const lastState = lastSpeechStateRef.current;
              const lastChange = vadLastChangeRef.current;

              if (speaking && lastState !== "speaking" && now - lastChange > VAD_SPEAK_DEBOUNCE_MS) {
                lastSpeechStateRef.current = "speaking";
                vadLastChangeRef.current = now;
                setIsSpeaking(true);
                onSpeechStateChangeRef.current(true);
              } else if (!speaking && lastState !== "silent" && now - lastChange > VAD_SILENT_DEBOUNCE_MS) {
                lastSpeechStateRef.current = "silent";
                vadLastChangeRef.current = now;
                setIsSpeaking(false);
                onSpeechStateChangeRef.current(false);
              }
            }
          };
          
          console.log("[useMediaStream] Audio processing ready");
        } catch (audioErr) {
          console.error("[useMediaStream] Audio context error:", audioErr);
          handleMediaError("Failed to initialize audio processing");
        }
      } catch (err) {
        console.error("[useMediaStream] Media access error:", err);
        const message =
          err instanceof Error
            ? err.name === "NotAllowedError"
              ? "Microphone and camera permissions are required for the interview"
              : err.message
            : "Failed to access media devices";
        handleMediaError(message);
      }
    }

    void setupMedia();

    return () => {
      console.log("[useMediaStream] Cleaning up media stream...");
      isMounted = false;

      if (processorRef.current) {
        processorRef.current.disconnect();
        processorRef.current = null;
      }

      if (micSourceRef.current) {
        micSourceRef.current.disconnect();
        micSourceRef.current = null;
      }

      if (audioContextRef.current) {
        void audioContextRef.current.close();
        audioContextRef.current = null;
      }

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        setStream(null);
      }

      vadAnalyserRef.current = null;
    };
  }, [enabled, handleMediaError]);

  // Handle video track enabled state
  useEffect(() => {
    if (!streamRef.current) return;
    streamRef.current.getVideoTracks().forEach((track) => {
      track.enabled = cameraEnabled;
    });
  }, [cameraEnabled]);

  // Handle audio track enabled state
  useEffect(() => {
    if (!streamRef.current) return;
    streamRef.current.getAudioTracks().forEach((track) => {
      track.enabled = micEnabled;
    });
  }, [micEnabled]);

  const toggleMic = useCallback((value: boolean) => {
    setMicEnabled(value);
  }, []);

  const toggleCamera = useCallback((value: boolean) => {
    setCameraEnabled(value);
  }, []);

  return {
    stream,
    micLevel,
    isSpeaking,
    hasPermission,
    error,
    setMicEnabled: toggleMic,
    setCameraEnabled: toggleCamera,
    micEnabled,
    cameraEnabled,
    videoRef,
  };
}
