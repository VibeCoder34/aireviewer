"use client";

import { Bot, Sparkles } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { Card } from "@/components/ui/card";
import { InterviewWaveform } from "./InterviewWaveform";
import type { AIAvatarProps } from "@/lib/interview-types";

/**
 * AI interviewer avatar with conversation state indicators
 */
export function AIAvatar({ conversationState }: AIAvatarProps) {
  return (
    <Card className="relative overflow-hidden rounded-3xl border border-white/15 bg-black/65 p-0">
      {/* Header */}
      <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3 text-sm text-white/80">
        <Bot className="h-4 w-4 text-primary" />
        AI Reviewer
      </div>

      {/* Avatar Content */}
      <div className="flex aspect-video w-full flex-col items-center justify-center gap-6 px-6">
        {/* Pulsing Avatar */}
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
            boxShadow:
              "0 0 30px color-mix(in oklab, var(--primary) 35%, transparent)",
          }}
        >
          <Sparkles className="h-8 w-8 text-primary" />
        </motion.div>

        {/* Waveform */}
        <div className="w-full max-w-sm">
          <InterviewWaveform state={conversationState} />
        </div>

        {/* State Indicator */}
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
  );
}
