"use client";

import { AnimatePresence, motion } from "framer-motion";
import type { InterviewWaveformProps } from "@/lib/interview-types";

const WAVE_BARS = [14, 20, 28, 34, 40, 36, 30, 24, 18, 12];

/**
 * Visual representation of AI and candidate voice activity
 */
export function InterviewWaveform({ state }: InterviewWaveformProps) {
  const isThinking = state === "thinking";
  const isAISpeaking = state === "ai-speaking";
  const isCandidateSpeaking = state === "candidate-speaking";

  return (
    <div className="relative flex h-20 items-end justify-center gap-1.5 rounded-2xl border border-white/10 bg-black/35 px-5 py-4 backdrop-blur-md">
      {/* Thinking Shimmer Effect */}
      <AnimatePresence>
        {isThinking && (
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
            transition={{
              duration: 1.6,
              repeat: Number.POSITIVE_INFINITY,
              ease: "linear",
            }}
          />
        )}
      </AnimatePresence>

      {/* Wave Bars */}
      {WAVE_BARS.map((baseHeight, index) => (
        <motion.div
          key={index}
          className="w-1.5 rounded-full bg-primary"
          style={{
            boxShadow:
              "0 0 18px color-mix(in oklab, var(--primary) 45%, transparent)",
          }}
          animate={
            isAISpeaking
              ? {
                  height: [baseHeight, baseHeight + 18, baseHeight],
                  opacity: [0.65, 1, 0.65],
                }
              : isCandidateSpeaking
                ? {
                    height: [baseHeight - 3, baseHeight + 8, baseHeight - 3],
                    opacity: [0.4, 0.8, 0.4],
                  }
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
