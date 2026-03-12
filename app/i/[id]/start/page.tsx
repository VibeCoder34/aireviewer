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

type ConversationState = "ai-speaking" | "candidate-speaking" | "thinking";

type TranscriptEntry = {
  role: "assistant" | "candidate";
  text: string;
  timestamp: string;
};

const waveBars = [14, 20, 28, 34, 40, 36, 30, 24, 18, 12];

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
  const [questionText, setQuestionText] = React.useState<string>("Connecting to your AI interviewer...");
  const [lastCandidateText, setLastCandidateText] = React.useState<string>("");
  const [conversationState, setConversationState] = React.useState<ConversationState>("ai-speaking");
  const [isRecording, setIsRecording] = React.useState(false);
  const [isEndingInterview, setIsEndingInterview] = React.useState(false);
  const [transcript, setTranscript] = React.useState<TranscriptEntry[]>([]);

  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const mediaRecorderRef = React.useRef<MediaRecorder | null>(null);
  const recordingChunksRef = React.useRef<BlobPart[]>([]);
  const wsRef = React.useRef<WebSocket | null>(null);
  const audioContextRef = React.useRef<AudioContext | null>(null);
  const micSourceRef = React.useRef<MediaStreamAudioSourceNode | null>(null);
  const processorRef = React.useRef<ScriptProcessorNode | null>(null);
  const vadAnalyserRef = React.useRef<AnalyserNode | null>(null);
  const lastSpeechStateRef = React.useRef<"silent" | "speaking">("silent");
  const vadLastChangeRef = React.useRef<number>(performance.now());
  const [connectionStatus, setConnectionStatus] = React.useState<"connecting" | "connected" | "error">("connecting");
  const [micLevel, setMicLevel] = React.useState(0);
  const connectionStatusRef = React.useRef(connectionStatus);
  const conversationStateRef = React.useRef(conversationState);
  const isEndingInterviewRef = React.useRef(isEndingInterview);
  const micLevelUpdateRef = React.useRef<number>(0);
  const endInterviewRef = React.useRef<(() => Promise<void>) | null>(null);
  const firstResponseReceivedRef = React.useRef(false);
  const readyForCandidateSpeechRef = React.useRef(false);
  const responseInProgressRef = React.useRef(false);
  const outputAudioContextRef = React.useRef<AudioContext | null>(null);
  const outputAudioQueueRef = React.useRef<Int16Array[]>([]);
  const outputAudioNextStartRef = React.useRef<number>(0);
  const OUTPUT_SAMPLE_RATE = 24000;
  connectionStatusRef.current = connectionStatus;
  conversationStateRef.current = conversationState;
  isEndingInterviewRef.current = isEndingInterview;
  const recordingConsent = searchParams.get("recording") === "1";
  const interviewSessionId = searchParams.get("session") ?? params.id;

  const playOutputAudioRef = React.useRef<(pcmInt16: Int16Array) => void>();
  playOutputAudioRef.current = (pcmInt16: Int16Array) => {
    const ctx = outputAudioContextRef.current;
    if (!ctx || pcmInt16.length === 0) return;
    const float32 = new Float32Array(pcmInt16.length);
    for (let i = 0; i < pcmInt16.length; i++) {
      float32[i] = pcmInt16[i] / 32768;
    }
    const buf = ctx.createBuffer(1, float32.length, OUTPUT_SAMPLE_RATE);
    buf.copyToChannel(float32, 0);
    const source = ctx.createBufferSource();
    source.buffer = buf;
    source.connect(ctx.destination);
    const now = ctx.currentTime;
    const start = Math.max(now, outputAudioNextStartRef.current);
    source.start(start);
    source.stop(start + buf.duration);
    outputAudioNextStartRef.current = start + buf.duration;
  };

  React.useEffect(() => {
    // Don't setup if interview is ending
    if (isEndingInterview) return;
    
    // AbortController to cancel fetch if component unmounts (React Strict Mode)
    const abortController = new AbortController();
    let isMounted = true;

    // Close any existing connection before creating a new one
    if (wsRef.current) {
      console.log("[Realtime] Closing existing WebSocket before new setup");
      wsRef.current.close();
      wsRef.current = null;
    }

    async function setupRealtime() {
      try {
        console.log("[Realtime] Starting setup...");
        const response = await fetch("/api/realtime-session", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            interviewId: interviewSessionId,
          }),
          signal: abortController.signal,
        });

        // Check if component was unmounted during fetch
        if (!isMounted) {
          console.log("[Realtime] Component unmounted during fetch, aborting setup");
          return;
        }

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          const msg =
            (data as { error?: string; details?: string }).error ||
            (data as { details?: string }).details ||
            `Sunucu hatası (${response.status})`;
          toast.error(msg);
          setConnectionStatus("error");
          setQuestionText("Bağlantı kurulamadı. Sayfayı yenileyin.");
          return;
        }

        if (!data.clientSecret) {
          toast.error("Oturum bilgisi alınamadı.");
          setConnectionStatus("error");
          return;
        }

        // Double-check we're still mounted before creating WebSocket
        if (!isMounted) {
          console.log("[Realtime] Component unmounted, skipping WebSocket creation");
          return;
        }

        const protocol = `openai-insecure-api-key.${data.clientSecret}`;
        const wsUrl = `wss://api.openai.com/v1/realtime?model=${encodeURIComponent(data.model)}`;
        console.log("[Realtime] Creating WebSocket connection to:", wsUrl);
        
        const ws = new WebSocket(wsUrl, ["realtime", protocol]);
        wsRef.current = ws;

        let responseCreateSent = false;
        const sendResponseCreate = () => {
          if (responseCreateSent || ws.readyState !== WebSocket.OPEN) {
            console.log("[Realtime] sendResponseCreate blocked:", { responseCreateSent, readyState: ws.readyState });
            return;
          }
          responseCreateSent = true;
          console.log("[Realtime] Sending initial response.create");
          try {
            ws.send(JSON.stringify({ type: "response.create" }));
          } catch {
            // ignore
          }
        };

        ws.addEventListener("open", () => {
          console.log("[Realtime] WebSocket OPEN");
          setConversationState("thinking");
          setConnectionStatus("connecting");
          // session.created gelmezse 2 sn sonra response.create gönder (fallback)
          const fallbackTimer = setTimeout(() => {
            console.log("[Realtime] Fallback: sending response.create after 2s");
            sendResponseCreate();
          }, 2000);
          const onSessionReady = () => {
            console.log("[Realtime] session.created received, sending response.create");
            clearTimeout(fallbackTimer);
            sendResponseCreate();
          };
          (ws as any).__onSessionReady = onSessionReady;
        });

        ws.addEventListener("error", (e) => {
          // Don't show error if we're intentionally ending the interview
          if (isEndingInterviewRef.current) return;
          console.error("[Realtime] WebSocket ERROR:", e);
          toast.error("Realtime connection error occurred.");
          setConnectionStatus("error");
          setConversationState("thinking");
        });

        ws.addEventListener("message", (event) => {
          try {
            const serverEvent = JSON.parse(event.data as string) as { type?: string; [key: string]: any };
            console.log("[Realtime] Event:", serverEvent.type, serverEvent.type === "response.done" || serverEvent.type === "error" ? serverEvent : "");

            // Text modality (output_modalities: ["text"])
            if (serverEvent.type === "response.output_text.delta") {
              const textDelta = serverEvent.delta?.text ?? "";
              if (textDelta) {
                firstResponseReceivedRef.current = true;
                setConversationState("ai-speaking");
                setQuestionText((prev) => (prev === "Connecting to your AI interviewer..." ? textDelta : prev + textDelta));
              }
            }

            // AI ilk kez yanıt verdiğinde bağlantı hazır
            if (
              (serverEvent.type === "response.output_audio_transcript.delta" ||
                serverEvent.type === "response.output_text.delta") &&
              connectionStatusRef.current === "connecting"
            ) {
              setConnectionStatus("connected");
            }

            // Audio modality (default) – transcript of assistant speech
            if (serverEvent.type === "response.output_audio_transcript.delta") {
              const textDelta = serverEvent.delta ?? "";
              if (textDelta) {
                firstResponseReceivedRef.current = true;
                setConversationState("ai-speaking");
                setQuestionText((prev) => (prev === "Connecting to your AI interviewer..." ? textDelta : prev + textDelta));
              }
            }

            if (serverEvent.type === "response.output_text.done") {
              const fullText = serverEvent.output_text?.[0]?.content ?? "";
              if (fullText) {
                setConversationState("candidate-speaking");
                setQuestionText(fullText);
                setTranscript((prev) => [
                  ...prev,
                  {
                    role: "assistant",
                    text: fullText,
                    timestamp: new Date().toISOString(),
                  },
                ]);
              }
            }

            // When audio response is done, use transcript for subtitles
            if (serverEvent.type === "response.output_audio_transcript.done") {
              const fullText = serverEvent.transcript ?? "";
              if (fullText) {
                setConversationState("candidate-speaking");
                setQuestionText(fullText);
                setTranscript((prev) => [
                  ...prev,
                  {
                    role: "assistant",
                    text: fullText,
                    timestamp: new Date().toISOString(),
                  },
                ]);
                // Delay enabling speech detection to prevent VAD from triggering
                // on AI's own audio output ending (echo/feedback prevention)
                setTimeout(() => {
                  readyForCandidateSpeechRef.current = true;
                }, 1500);
              }
            }

            if (serverEvent.type === "response.created") {
              setConversationState("thinking");
              outputAudioNextStartRef.current = 0;
              // Mark that a response is being generated
              responseInProgressRef.current = true;
              // Disable speech detection while AI is generating a response
              readyForCandidateSpeechRef.current = false;
            }

            // AI ses çıkışını oynat
            if (serverEvent.type === "response.output_audio.delta" && serverEvent.delta) {
              try {
                const binary = atob(serverEvent.delta);
                const bytes = new Uint8Array(binary.length);
                for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
                const int16 = new Int16Array(bytes.buffer, 0, bytes.length / 2);
                if (!outputAudioContextRef.current) {
                  outputAudioContextRef.current = new AudioContext({ sampleRate: OUTPUT_SAMPLE_RATE });
                }
                const ctx = outputAudioContextRef.current;
                const play = () => playOutputAudioRef.current?.(int16);
                if (ctx.state === "suspended") {
                  ctx.resume().then(play);
                } else {
                  play();
                }
              } catch (e) {
                console.warn("[Realtime] Audio playback error:", e);
              }
            }

            // Oturum hazır olduğunda ilk yanıtı tetikle
            if (serverEvent.type === "session.created") {
              setConnectionStatus("connected");
              const t = (ws as any).__connectTimeout;
              if (t) clearTimeout(t);
              const onReady = (ws as any).__onSessionReady;
              if (typeof onReady === "function") onReady();
            }

            // Aday konuşmasının metni (input_audio_transcription)
            if (serverEvent.type === "conversation.item.input_audio_transcription.completed") {
              const transcriptText = serverEvent.transcript ?? "";
              if (transcriptText.trim()) {
                setLastCandidateText(transcriptText);
                setTranscript((prev) => [
                  ...prev,
                  {
                    role: "candidate",
                    text: transcriptText,
                    timestamp: new Date().toISOString(),
                  },
                ]);
              }
            }

            // AI end_interview tool çağırdığında oturumu kapat
            if (serverEvent.type === "response.output_item.added") {
              const item = serverEvent.item;
              if (item?.type === "function_call" && item?.name === "end_interview") {
                endInterviewRef.current?.();
              }
            }
            if (serverEvent.type === "response.done") {
              // Mark that response generation is complete
              responseInProgressRef.current = false;
              const output = serverEvent.response?.output ?? [];
              const endCall = output.some(
                (item: { type?: string; name?: string }) =>
                  item?.type === "function_call" && item?.name === "end_interview",
              );
              if (endCall) endInterviewRef.current?.();
            }

            // Server VAD speech events - with guards to prevent double responses
            if (serverEvent.type === "input_audio_buffer.speech_started") {
              // Only mark as candidate speaking if system is ready for speech
              if (readyForCandidateSpeechRef.current) {
                setConversationState("candidate-speaking");
              }
            }
            if (serverEvent.type === "input_audio_buffer.speech_stopped") {
              // Only trigger response if:
              // 1. System is ready for candidate speech (AI finished + delay passed)
              // 2. Candidate was actually speaking
              // 3. No response is currently in progress
              const canTriggerResponse =
                readyForCandidateSpeechRef.current &&
                conversationStateRef.current === "candidate-speaking" &&
                !responseInProgressRef.current;
              
              console.log("[Realtime] speech_stopped:", {
                ready: readyForCandidateSpeechRef.current,
                state: conversationStateRef.current,
                inProgress: responseInProgressRef.current,
                canTrigger: canTriggerResponse
              });
              
              if (canTriggerResponse) {
                console.log("[Realtime] Triggering response.create after candidate speech");
                setConversationState("thinking");
                readyForCandidateSpeechRef.current = false; // Prevent multiple triggers
                responseInProgressRef.current = true; // Mark response as starting
                // Manually trigger AI response after candidate stops speaking
                if (ws.readyState === WebSocket.OPEN) {
                  try {
                    ws.send(JSON.stringify({ type: "response.create" }));
                  } catch {
                    // ignore send errors
                  }
                }
              }
            }

            // Hata event'ini logla
            if (serverEvent.type === "error") {
              console.error("[Realtime] Server error:", serverEvent);
              setConnectionStatus("error");
              toast.error(serverEvent.error?.message ?? "AI connection error.");
            }
          } catch {
            // Ignore malformed messages or non-JSON frames.
          }
        });

        ws.addEventListener("close", (event) => {
          console.log("[Realtime] WebSocket CLOSE:", { code: event.code, reason: event.reason, wasClean: event.wasClean });
          // Use ref to get current value (state might be stale in closure)
          if (!isEndingInterviewRef.current) {
            setConversationState("thinking");
            setConnectionStatus("error");
            if (event.code !== 1000 && event.code !== 1001) {
              const reason = event.reason || "";
              const msg =
                reason.length > 0
                  ? `Connection closed: ${reason}`
                  : `Connection closed (code: ${event.code}). Please refresh the page.`;
              toast.error(msg);
              setQuestionText("Connection lost. Please refresh and try again.");
            }
          }
        });

        // 12 sn içinde ilk yanıt gelmezse uyar
        const connectTimeout = setTimeout(() => {
          if (!firstResponseReceivedRef.current) {
            setQuestionText("Yanıt gecikiyor. Sayfayı yenileyin veya mikrofon iznini kontrol edin.");
            setConnectionStatus("error");
            toast.error("AI yanıt vermedi. Sayfayı yenileyin veya konsolu (F12) kontrol edin.");
          }
        }, 12000);
        (ws as any).__connectTimeout = connectTimeout;
      } catch (err) {
        // Ignore abort errors (component unmounted)
        if (err instanceof Error && err.name === "AbortError") {
          console.log("[Realtime] Fetch aborted (component unmounted)");
          return;
        }
        const message = err instanceof Error ? err.message : "Connection failed.";
        toast.error(message);
        setConnectionStatus("error");
        setQuestionText("Connection failed. Please refresh the page.");
      }
    }

    void setupRealtime();

    return () => {
      // Mark as unmounted and abort any pending fetch
      isMounted = false;
      abortController.abort();
      console.log("[Realtime] Cleanup: aborting and closing connections");
      
      const ws = wsRef.current;
      if (ws) {
        const t = (ws as any).__connectTimeout;
        if (t) clearTimeout(t);
        ws.close();
        wsRef.current = null;
      }
      if (outputAudioContextRef.current) {
        void outputAudioContextRef.current.close();
        outputAudioContextRef.current = null;
      }
      firstResponseReceivedRef.current = false;
      readyForCandidateSpeechRef.current = false;
      responseInProgressRef.current = false;
    };
  }, [interviewSessionId, isEndingInterview]);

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

        try {
          const audioContext = new AudioContext({ sampleRate: 24000 });
          audioContextRef.current = audioContext;
          if (audioContext.state === "suspended") {
            try {
              await audioContext.resume();
            } catch {
              // Bazı tarayıcılarda resume kullanıcı etkileşimi gerektirir
            }
          }
          const source = audioContext.createMediaStreamSource(stream);
          micSourceRef.current = source;

          const processor = audioContext.createScriptProcessor(2048, 1, 1);
          processorRef.current = processor;

          const vadAnalyser = audioContext.createAnalyser();
          vadAnalyser.fftSize = 1024;
          vadAnalyserRef.current = vadAnalyser;

          source.connect(vadAnalyser);
          source.connect(processor);
          // Connect to a silent gain node instead of destination to prevent feedback loop
          const silentGain = audioContext.createGain();
          silentGain.gain.value = 0;
          silentGain.connect(audioContext.destination);
          processor.connect(silentGain);

          const pcmBuffer = new Int16Array(2048);

          processor.onaudioprocess = (event) => {
            const channelData = event.inputBuffer.getChannelData(0);
            for (let i = 0; i < channelData.length; i += 1) {
              const sample = Math.max(-1, Math.min(1, channelData[i]));
              pcmBuffer[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
            }

            // Don't send audio while AI is speaking to prevent echo-triggered double responses
            const currentState = conversationStateRef.current;
            const shouldSendAudio = currentState !== "ai-speaking";

            if (shouldSendAudio && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
              const audioBase64 = btoa(
                String.fromCharCode.apply(
                  null,
                  Array.from(new Uint8Array(pcmBuffer.buffer)) as number[],
                ),
              );

              const eventPayload = {
                type: "input_audio_buffer.append",
                audio: audioBase64,
              };

              wsRef.current.send(JSON.stringify(eventPayload));
            }

            if (vadAnalyserRef.current) {
              const dataArray = new Uint8Array(vadAnalyserRef.current.frequencyBinCount);
              vadAnalyserRef.current.getByteTimeDomainData(dataArray);
              let sumSquares = 0;
              for (let i = 0; i < dataArray.length; i += 1) {
                const normalized = (dataArray[i] - 128) / 128;
                sumSquares += normalized * normalized;
              }
              const rms = Math.sqrt(sumSquares / dataArray.length);
              const now = performance.now();
              if (now - (micLevelUpdateRef.current ?? 0) > 150) {
                micLevelUpdateRef.current = now;
                setMicLevel(Math.min(1, rms * 10));
              }

              const isSpeaking = rms > 0.025;
              const lastState = lastSpeechStateRef.current;
              const lastChange = vadLastChangeRef.current;

              if (isSpeaking && lastState !== "speaking" && now - lastChange > 150) {
                lastSpeechStateRef.current = "speaking";
                vadLastChangeRef.current = now;
                setConversationState("candidate-speaking");
              } else if (!isSpeaking && lastState !== "silent" && now - lastChange > 350) {
                lastSpeechStateRef.current = "silent";
                vadLastChangeRef.current = now;
                // Server VAD handles commit/response – no manual commit (prevents buffer error)
                setConversationState("thinking");
              }
            }
          };
        } catch {
          // If audio context or VAD fails, keep the rest of the UI functional.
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
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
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
      const formData = new FormData();
      formData.append("interviewId", interviewSessionId);
      formData.append("recording", inactiveBlob, "recording.webm");

      const response = await fetch("/api/interviews/recording", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        return null;
      }

      const payload = (await response.json()) as { url?: string | null };
      return payload.url ?? null;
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
    const formData = new FormData();
    formData.append("interviewId", interviewSessionId);
    formData.append("recording", blob, "recording.webm");

    const response = await fetch("/api/interviews/recording", {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as { url?: string | null };
    return payload.url ?? null;
  }

  async function endInterview() {
    if (isEndingInterview) return;
    setIsEndingInterview(true);

    try {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.close();
        wsRef.current = null;
      }

      const uploadedUrl = await finalizeRecording();
      if (recordingConsent) {
        if (uploadedUrl) {
          toast.success("Interview recording uploaded successfully.");
        } else {
          toast.error("Recording was enabled, but no video was captured.");
        }
      }

      try {
        if (transcript.length > 0) {
          await fetch("/api/interviews/transcript", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              interviewId: interviewSessionId,
              transcript,
            }),
          });
        }
      } catch {
        // Persisting transcript is non-critical for ending the interview.
      }

      // Mark the interview as completed on the server, regardless of recording state.
      try {
        await fetch("/api/interviews/complete", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            interviewId: interviewSessionId,
          }),
        });
      } catch {
        // Non-fatal – the interview can still be reviewed, but status may remain stale.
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
  endInterviewRef.current = endInterview;

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#06080f] text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(99,102,241,0.18),transparent_58%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_bottom,rgba(14,165,233,0.12),transparent_48%)]" />

      <div className="relative z-10 flex min-h-screen flex-col">
        <header className="flex items-center justify-between gap-4 px-5 py-4 md:px-8">
          <p className="text-sm font-medium tracking-wide text-white/75">AI Interview Session</p>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2" title="Mikrofon seviyesi - konuşunca dolmalı">
              <Mic className="h-4 w-4 text-white/60" />
              <div className="h-2 w-16 overflow-hidden rounded-full bg-white/20">
                <motion.div
                  className="h-full bg-primary"
                  animate={{ width: `${Math.round(micLevel * 100)}%` }}
                  transition={{ duration: 0.1 }}
                />
              </div>
            </div>
            <div
              className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                connectionStatus === "connected"
                  ? "bg-emerald-500/20 text-emerald-300"
                  : connectionStatus === "error"
                    ? "bg-red-500/20 text-red-300"
                    : "bg-amber-500/20 text-amber-300"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  connectionStatus === "connected"
                    ? "bg-emerald-400"
                    : connectionStatus === "error"
                      ? "bg-red-400"
                      : "animate-pulse bg-amber-400"
                }`}
              />
              {connectionStatus === "connected"
                ? "AI hazır"
                : connectionStatus === "error"
                  ? "Bağlantı hatası"
                  : "Bağlanıyor..."}
            </div>
          </div>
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
              <p className="text-sm uppercase tracking-wide text-white/60">Canlı Altyazılar</p>
              {lastCandidateText ? (
                <p className="mt-2 text-base font-medium text-white/90 md:text-lg">
                  <span className="text-primary/90">Siz: </span>
                  {lastCandidateText}
                </p>
              ) : null}
              <p className="mt-2 text-xl font-medium leading-snug text-white md:text-2xl">
                {lastCandidateText ? (
                  <span className="text-emerald-200/95">AI: </span>
                ) : null}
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
