/**
 * Shared types for Interview Room hooks and components
 */

export type ConversationState = "ai-speaking" | "candidate-speaking" | "thinking";

export type ConnectionStatus = "connecting" | "connected" | "error";

export type TranscriptEntry = {
  role: "assistant" | "candidate";
  text: string;
  timestamp: string;
};

export type InterviewError = {
  type: "media" | "connection" | "recording" | "general";
  message: string;
  recoverable: boolean;
};

export type RealtimeServerEvent = {
  type: string;
  delta?: string;
  transcript?: string;
  response?: {
    output?: Array<{ type?: string; name?: string }>;
  };
  item?: {
    type?: string;
    name?: string;
  };
  error?: {
    message?: string;
  };
  output_text?: Array<{ content?: string }>;
  [key: string]: unknown;
};

export type RealtimeSessionResponse = {
  model: string;
  sessionId?: string;
  clientSecret: string;
  clientSecretExpiresAt: number;
  candidate: {
    id: string;
    name: string;
  };
  job: {
    title: string;
  };
};

export interface UseInterviewRealtimeOptions {
  interviewId: string;
  enabled: boolean;
  onTranscriptUpdate: (entry: TranscriptEntry) => void;
  onError: (error: InterviewError) => void;
}

export interface UseInterviewRealtimeReturn {
  connectionStatus: ConnectionStatus;
  conversationState: ConversationState;
  currentText: string;
  lastCandidateText: string;
  isReady: boolean;
  sendAudioChunk: (pcmBase64: string) => void;
  triggerResponse: () => void;
  disconnect: () => void;
}

export interface UseMediaStreamOptions {
  enabled: boolean;
  onAudioChunk: (pcmBase64: string) => void;
  onSpeechStateChange: (speaking: boolean) => void;
  onError: (error: InterviewError) => void;
}

export interface UseMediaStreamReturn {
  stream: MediaStream | null;
  micLevel: number;
  isSpeaking: boolean;
  hasPermission: boolean;
  error: InterviewError | null;
  setMicEnabled: (enabled: boolean) => void;
  setCameraEnabled: (enabled: boolean) => void;
  micEnabled: boolean;
  cameraEnabled: boolean;
  videoRef: React.RefObject<HTMLVideoElement | null>;
}

export interface UseInterviewAudioOptions {
  sampleRate?: number;
}

export interface UseInterviewAudioReturn {
  playAudioChunk: (pcmInt16: Int16Array) => void;
  stopPlayback: () => void;
  isPlaying: boolean;
}

export interface UseInterviewRecordingOptions {
  interviewId: string;
  enabled: boolean;
  stream: MediaStream | null;
  onError: (error: InterviewError) => void;
}

export interface UseInterviewRecordingReturn {
  isRecording: boolean;
  finalizeAndUpload: () => Promise<string | null>;
  stopRecording: () => void;
}

export type InterviewBranding = {
  companyName: string;
  logoUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  tagline?: string;
};

export interface InterviewHeaderProps {
  connectionStatus: ConnectionStatus;
  micLevel: number;
  error: InterviewError | null;
  branding?: InterviewBranding | null;
}

export interface InterviewWaveformProps {
  state: ConversationState;
}

export interface InterviewTranscriptProps {
  currentAIText: string;
  lastCandidateText: string;
}

export interface InterviewControlsProps {
  micEnabled: boolean;
  cameraEnabled: boolean;
  isEnding: boolean;
  onToggleMic: () => void;
  onToggleCamera: () => void;
  onEndInterview: () => void;
}

export interface CandidateVideoProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  cameraEnabled: boolean;
  isRecording: boolean;
}

export interface AIAvatarProps {
  conversationState: ConversationState;
}
