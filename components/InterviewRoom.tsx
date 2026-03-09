"use client";

import { motion } from "framer-motion";
import { Mic, MicOff, PhoneOff, Video } from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

function InterviewSphere() {
  return (
    <motion.div
      aria-hidden="true"
      className="relative flex h-52 w-52 items-center justify-center rounded-full border border-primary/30 bg-primary/5 md:h-64 md:w-64"
      animate={{
        scale: [1, 1.05, 1],
      }}
      transition={{
        duration: 3.5,
        ease: "easeInOut",
        repeat: Number.POSITIVE_INFINITY,
      }}
      style={{
        boxShadow:
          "0 0 0 1px color-mix(in oklab, var(--primary) 20%, transparent), 0 0 40px color-mix(in oklab, var(--primary) 30%, transparent)",
      }}
    >
      <div className="text-center">
        <p className="text-sm font-medium text-muted-foreground">AI Interviewer</p>
        <p className="text-xl font-semibold tracking-tight">Listening...</p>
      </div>
    </motion.div>
  );
}

type InterviewRoomProps = {
  completion?: number;
  candidateName?: string;
};

export function InterviewRoom({
  completion = 38,
  candidateName = "Candidate",
}: InterviewRoomProps) {
  const [micEnabled, setMicEnabled] = React.useState(true);

  return (
    <section className="relative h-screen w-full overflow-hidden bg-background text-foreground">
      <Progress
        value={completion}
        className="absolute left-0 top-0 z-20 h-1 rounded-none bg-muted/70"
        aria-label="Interview completion progress"
      />

      <aside className="fixed right-4 top-6 z-20 w-36 overflow-hidden rounded-2xl border border-border bg-card shadow-md sm:w-44 md:right-6 md:w-52">
        <div className="aspect-video w-full bg-muted/70">
          <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-muted-foreground">
            <Video className="h-5 w-5" aria-hidden="true" />
            <span className="text-xs">{candidateName}</span>
          </div>
        </div>
      </aside>

      <div className="flex h-full items-center justify-center px-6">
        <InterviewSphere />
      </div>

      <div className="pointer-events-none fixed inset-x-0 bottom-6 z-20 flex justify-center px-4">
        <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-border bg-card/95 p-2 shadow-lg backdrop-blur">
          <Button
            type="button"
            variant={micEnabled ? "secondary" : "outline"}
            className="min-w-36"
            onClick={() => setMicEnabled((prev) => !prev)}
            aria-pressed={micEnabled}
            aria-label={micEnabled ? "Mute microphone" : "Unmute microphone"}
          >
            {micEnabled ? (
              <Mic className="h-4 w-4" aria-hidden="true" />
            ) : (
              <MicOff className="h-4 w-4" aria-hidden="true" />
            )}
            {micEnabled ? "Microphone On" : "Microphone Off"}
          </Button>
          <Button type="button" variant="destructive" className="min-w-44">
            <PhoneOff className="h-4 w-4" aria-hidden="true" />
            Finish Interview
          </Button>
        </div>
      </div>
    </section>
  );
}

export { InterviewSphere };
