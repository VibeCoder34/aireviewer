"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type {
  ConversationState,
  ConnectionStatus,
  InterviewError,
  RealtimeServerEvent,
  TranscriptEntry,
  UseInterviewRealtimeOptions,
  UseInterviewRealtimeReturn,
} from "@/lib/interview-types";
import { useInterviewAudio } from "./useInterviewAudio";

const INITIAL_TEXT = "Connecting to your AI interviewer...";
const CONNECTION_TIMEOUT_MS = 20000; // Increased timeout for slow connections
const SESSION_READY_FALLBACK_MS = 3000;

/**
 * Hook to manage OpenAI Realtime WebSocket connection
 * Handles connection setup, message processing, transcription, and audio playback
 */
export function useInterviewRealtime(
  options: UseInterviewRealtimeOptions
): UseInterviewRealtimeReturn {
  const { interviewId, enabled, onTranscriptUpdate, onError } = options;

  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>("connecting");
  const [conversationState, setConversationState] = useState<ConversationState>("thinking");
  const [currentText, setCurrentText] = useState(INITIAL_TEXT);
  const [lastCandidateText, setLastCandidateText] = useState("");
  const [isReady, setIsReady] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const connectionStatusRef = useRef(connectionStatus);
  const conversationStateRef = useRef(conversationState);
  const firstResponseReceivedRef = useRef(false);
  const readyForCandidateSpeechRef = useRef(false);
  const responseInProgressRef = useRef(false);
  const isDisconnectingRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  const { playAudioChunk, stopPlayback } = useInterviewAudio();

  // Keep refs in sync
  connectionStatusRef.current = connectionStatus;
  conversationStateRef.current = conversationState;

  const handleError = useCallback(
    (message: string, recoverable = true) => {
      const error: InterviewError = {
        type: "connection",
        message,
        recoverable,
      };
      onError(error);
      setConnectionStatus("error");
    },
    [onError]
  );

  const sendMessage = useCallback((message: object) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      try {
        wsRef.current.send(JSON.stringify(message));
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }, []);

  const triggerResponse = useCallback(() => {
    if (!responseInProgressRef.current) {
      responseInProgressRef.current = true;
      readyForCandidateSpeechRef.current = false;
      setConversationState("thinking");
      sendMessage({ type: "response.create" });
    }
  }, [sendMessage]);

  const sendAudioChunk = useCallback(
    (pcmBase64: string) => {
      // Don't send audio while AI is speaking (echo prevention)
      if (conversationStateRef.current === "ai-speaking") {
        return;
      }
      // Only send if WebSocket is connected
      if (connectionStatusRef.current !== "connected") {
        return;
      }
      sendMessage({
        type: "input_audio_buffer.append",
        audio: pcmBase64,
      });
    },
    [sendMessage]
  );

  const disconnect = useCallback(() => {
    isDisconnectingRef.current = true;

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    if (wsRef.current) {
      wsRef.current.close(1000, "Interview ended");
      wsRef.current = null;
    }

    stopPlayback();
    setIsReady(false);
  }, [stopPlayback]);

  const processServerEvent = useCallback(
    (event: RealtimeServerEvent) => {
      const { type } = event;

      // Text modality delta
      if (type === "response.output_text.delta" || type === "response.output_audio_transcript.delta") {
        const textDelta = event.delta ?? "";
        if (textDelta) {
          firstResponseReceivedRef.current = true;
          setConversationState("ai-speaking");
          setCurrentText((prev) => (prev === INITIAL_TEXT ? textDelta : prev + textDelta));

          if (connectionStatusRef.current === "connecting") {
            setConnectionStatus("connected");
          }
        }
      }

      // Text response complete
      if (type === "response.output_text.done") {
        const fullText = event.output_text?.[0]?.content ?? "";
        if (fullText) {
          setConversationState("candidate-speaking");
          setCurrentText(fullText);
          onTranscriptUpdate({
            role: "assistant",
            text: fullText,
            timestamp: new Date().toISOString(),
          });
        }
      }

      // Audio transcript complete
      if (type === "response.output_audio_transcript.done") {
        const fullText = event.transcript ?? "";
        if (fullText) {
          setConversationState("candidate-speaking");
          setCurrentText(fullText);
          onTranscriptUpdate({
            role: "assistant",
            text: fullText,
            timestamp: new Date().toISOString(),
          });
          // Delay enabling speech detection for echo prevention
          setTimeout(() => {
            readyForCandidateSpeechRef.current = true;
          }, 1500);
        }
      }

      // Response started
      if (type === "response.created") {
        setConversationState("thinking");
        responseInProgressRef.current = true;
        readyForCandidateSpeechRef.current = false;
      }

      // Response complete
      if (type === "response.done") {
        responseInProgressRef.current = false;
        const output = event.response?.output ?? [];
        const endCall = output.some(
          (item) => item?.type === "function_call" && item?.name === "end_interview"
        );
        if (endCall) {
          // Interview ended by AI - will be handled by parent component
          setConversationState("thinking");
        } else {
          // Allow next candidate turn even if output_audio_transcript.done didn't fire or was reordered
          setTimeout(() => {
            readyForCandidateSpeechRef.current = true;
          }, 1500);
        }
      }

      // Audio playback
      if (type === "response.output_audio.delta" && event.delta) {
        try {
          const binary = atob(event.delta);
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
          }
          const int16 = new Int16Array(bytes.buffer, 0, bytes.length / 2);
          playAudioChunk(int16);
        } catch (e) {
          console.warn("[useInterviewRealtime] Audio decode error:", e);
        }
      }

      // Session created
      if (type === "session.created") {
        setConnectionStatus("connected");
        setIsReady(true);
      }

      // Candidate speech transcription
      if (type === "conversation.item.input_audio_transcription.completed") {
        const transcriptText = event.transcript ?? "";
        if (transcriptText.trim()) {
          setLastCandidateText(transcriptText);
          onTranscriptUpdate({
            role: "candidate",
            text: transcriptText,
            timestamp: new Date().toISOString(),
          });
        }
      }

      // Server VAD events
      if (type === "input_audio_buffer.speech_started") {
        if (readyForCandidateSpeechRef.current) {
          setConversationState("candidate-speaking");
        }
      }

      if (type === "input_audio_buffer.speech_stopped") {
        const canTriggerResponse =
          readyForCandidateSpeechRef.current &&
          conversationStateRef.current === "candidate-speaking" &&
          !responseInProgressRef.current;

        if (canTriggerResponse) {
          triggerResponse();
        }
      }

      // Error handling
      if (type === "error") {
        console.error("[useInterviewRealtime] Server error:", event);
        handleError(event.error?.message ?? "AI connection error");
      }
    },
    [onTranscriptUpdate, playAudioChunk, handleError, triggerResponse]
  );

  // Setup WebSocket connection
  useEffect(() => {
    if (!enabled || !interviewId || isDisconnectingRef.current) {
      return;
    }

    const abortController = new AbortController();
    abortControllerRef.current = abortController;
    let isMounted = true;

    // Close existing connection
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    async function setupConnection() {
      try {
        const response = await fetch("/api/realtime-session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ interviewId }),
          signal: abortController.signal,
        });

        if (!isMounted) return;

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          const msg = data.error || data.details || `Server error (${response.status})`;
          toast.error(msg);
          handleError(msg);
          setCurrentText("Connection failed. Please refresh the page.");
          return;
        }

        if (!data.clientSecret) {
          toast.error("Could not establish session");
          handleError("Session establishment failed");
          return;
        }

        if (!isMounted) return;

        // Create WebSocket connection
        const protocol = `openai-insecure-api-key.${data.clientSecret}`;
        const wsUrl = `wss://api.openai.com/v1/realtime?model=${encodeURIComponent(data.model)}`;
        const ws = new WebSocket(wsUrl, ["realtime", protocol]);
        wsRef.current = ws;

        let responseCreateSent = false;

        const sendInitialResponse = () => {
          if (responseCreateSent || ws.readyState !== WebSocket.OPEN) return;
          responseCreateSent = true;
          try {
            ws.send(JSON.stringify({ type: "response.create" }));
          } catch {
            // Ignore send errors
          }
        };

        ws.addEventListener("open", () => {
          console.log("[useInterviewRealtime] WebSocket connected");
          setConversationState("thinking");
          setConnectionStatus("connecting");

          // Fallback if session.created doesn't arrive
          const fallbackTimer = setTimeout(() => {
            console.log("[useInterviewRealtime] Fallback: sending initial response.create");
            sendInitialResponse();
          }, SESSION_READY_FALLBACK_MS);
          (ws as any).__fallbackTimer = fallbackTimer;
          (ws as any).__sendInitialResponse = () => {
            console.log("[useInterviewRealtime] Session ready, sending response.create");
            clearTimeout(fallbackTimer);
            sendInitialResponse();
          };
        });

        ws.addEventListener("message", (event) => {
          try {
            const serverEvent = JSON.parse(event.data as string) as RealtimeServerEvent;
            
            // Log important events
            if (["session.created", "response.created", "response.done", "error"].includes(serverEvent.type)) {
              console.log("[useInterviewRealtime] Event:", serverEvent.type, serverEvent);
            }

            // Trigger initial response on session ready
            if (serverEvent.type === "session.created") {
              const fn = (ws as any).__sendInitialResponse;
              if (typeof fn === "function") fn();
            }

            processServerEvent(serverEvent);
          } catch {
            // Ignore malformed messages
          }
        });

        ws.addEventListener("error", (e) => {
          if (isDisconnectingRef.current) return;
          console.error("[useInterviewRealtime] WebSocket error:", e);
          // Don't show error toast immediately - connection might recover
        });

        ws.addEventListener("close", (event) => {
          const timer = (ws as any).__fallbackTimer;
          if (timer) clearTimeout(timer);

          if (isDisconnectingRef.current) return;

          setConversationState("thinking");
          setConnectionStatus("error");

          if (event.code !== 1000 && event.code !== 1001) {
            const msg = event.reason || `Connection closed (code: ${event.code})`;
            toast.error(msg);
            setCurrentText("Connection lost. Please refresh and try again.");
          }
        });

        // Connection timeout
        const connectTimeout = setTimeout(() => {
          if (!firstResponseReceivedRef.current) {
            console.warn("[useInterviewRealtime] Connection timeout - no response received");
            console.log("[useInterviewRealtime] WebSocket state:", ws.readyState);
            console.log("[useInterviewRealtime] Connection status:", connectionStatusRef.current);
            setCurrentText("Response delayed. Please refresh or check microphone permissions.");
            handleError("AI did not respond in time");
          }
        }, CONNECTION_TIMEOUT_MS);
        (ws as any).__connectTimeout = connectTimeout;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        const message = err instanceof Error ? err.message : "Connection failed";
        toast.error(message);
        handleError(message);
        setCurrentText("Connection failed. Please refresh the page.");
      }
    }

    void setupConnection();

    return () => {
      isMounted = false;
      abortController.abort();

      const ws = wsRef.current;
      if (ws) {
        const t1 = (ws as any).__connectTimeout;
        const t2 = (ws as any).__fallbackTimer;
        if (t1) clearTimeout(t1);
        if (t2) clearTimeout(t2);
        ws.close();
        wsRef.current = null;
      }

      firstResponseReceivedRef.current = false;
      readyForCandidateSpeechRef.current = false;
      responseInProgressRef.current = false;
    };
  }, [interviewId, enabled, handleError, processServerEvent]);

  return {
    connectionStatus,
    conversationState,
    currentText,
    lastCandidateText,
    isReady,
    sendAudioChunk,
    triggerResponse,
    disconnect,
  };
}
