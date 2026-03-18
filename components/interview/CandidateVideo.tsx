"use client";

import { Video, VideoOff } from "lucide-react";
import { motion } from "framer-motion";
import { Card } from "@/components/ui/card";
import type { CandidateVideoProps } from "@/lib/interview-types";

/**
 * Candidate video feed with recording indicator
 */
export function CandidateVideo({
  videoRef,
  cameraEnabled,
  isRecording,
}: CandidateVideoProps) {
  return (
    <Card
      className="relative overflow-hidden rounded-3xl border border-white/15 bg-black/70 p-0"
      style={{
        boxShadow:
          "0 0 0 1px color-mix(in oklab, var(--primary) 25%, transparent), 0 0 42px color-mix(in oklab, var(--primary) 30%, transparent)",
      }}
    >
      {/* Recording Indicator */}
      {isRecording && (
        <div className="absolute left-4 top-4 z-20 inline-flex items-center gap-1.5 rounded-full border border-red-400/30 bg-red-500/20 px-2.5 py-1 text-xs font-semibold text-red-100">
          <motion.span
            className="h-2 w-2 rounded-full bg-red-400"
            animate={{ opacity: [1, 0.25, 1] }}
            transition={{ duration: 1, repeat: Number.POSITIVE_INFINITY }}
          />
          REC
        </div>
      )}

      {/* Header */}
      <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3 text-sm text-white/80">
        <Video className="h-4 w-4 text-primary" />
        You
      </div>

      {/* Video/Placeholder */}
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
  );
}
