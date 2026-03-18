"use client";

import { Mic, MicOff, PhoneOff, Video, VideoOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { InterviewControlsProps } from "@/lib/interview-types";

/**
 * Interview control buttons - mute, camera toggle, and end interview
 */
export function InterviewControls({
  micEnabled,
  cameraEnabled,
  isEnding,
  onToggleMic,
  onToggleCamera,
  onEndInterview,
}: InterviewControlsProps) {
  return (
    <footer className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-black/70 px-4 py-4 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-3xl items-center justify-center gap-3">
        {/* Mic Toggle */}
        <Button
          variant="outline"
          className="border-white/20 bg-white/5 text-white hover:bg-white/10"
          onClick={onToggleMic}
          disabled={isEnding}
        >
          {micEnabled ? (
            <Mic className="h-4 w-4" />
          ) : (
            <MicOff className="h-4 w-4" />
          )}
          {micEnabled ? "Mute" : "Unmute"}
        </Button>

        {/* Camera Toggle */}
        <Button
          variant="outline"
          className="border-white/20 bg-white/5 text-white hover:bg-white/10"
          onClick={onToggleCamera}
          disabled={isEnding}
        >
          {cameraEnabled ? (
            <Video className="h-4 w-4" />
          ) : (
            <VideoOff className="h-4 w-4" />
          )}
          {cameraEnabled ? "Camera On" : "Camera Off"}
        </Button>

        {/* End Interview */}
        <Button
          variant="destructive"
          className="min-w-44"
          onClick={onEndInterview}
          disabled={isEnding}
        >
          <PhoneOff className="h-4 w-4" />
          {isEnding ? "Ending..." : "End Interview"}
        </Button>
      </div>
    </footer>
  );
}
