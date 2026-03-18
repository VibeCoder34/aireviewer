"use client";

import { Card } from "@/components/ui/card";
import type { InterviewTranscriptProps } from "@/lib/interview-types";

/**
 * Live subtitles/transcript display for the interview
 */
export function InterviewTranscript({
  currentAIText,
  lastCandidateText,
}: InterviewTranscriptProps) {
  return (
    <div className="pointer-events-none absolute bottom-28 left-1/2 z-20 w-[min(96vw,860px)] -translate-x-1/2 px-4 md:bottom-32">
      <Card className="border-white/15 bg-black/40 p-5 text-center shadow-xl backdrop-blur-md md:p-6">
        <p className="text-sm uppercase tracking-wide text-white/60">
          Live Subtitles
        </p>

        {lastCandidateText && (
          <p className="mt-2 text-base font-medium text-white/90 md:text-lg">
            <span className="text-primary/90">You: </span>
            {lastCandidateText}
          </p>
        )}

        <p className="mt-2 text-xl font-medium leading-snug text-white md:text-2xl">
          {lastCandidateText && (
            <span className="text-emerald-200/95">AI: </span>
          )}
          {currentAIText}
        </p>
      </Card>
    </div>
  );
}
