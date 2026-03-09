"use client";

import * as React from "react";
import { useParams } from "next/navigation";

import { InterviewReport } from "@/components/InterviewReport";
import { getInterviewRecording } from "@/lib/interview-recording-store";

export default function ReviewPage() {
  const { id } = useParams<{ id: string }>();
  const [recordingUrl, setRecordingUrl] = React.useState<string | null>(null);

  React.useEffect(() => {
    const recording = getInterviewRecording(id);
    setRecordingUrl(recording?.url ?? null);
  }, [id]);

  return (
    <main className="min-h-screen w-full bg-background">
      <InterviewReport
        candidateName={`Candidate ${id}`}
        matchScore={84}
        keyStrengths={[
          "Communicates clearly under pressure",
          "Provides structured examples with measurable outcomes",
          "Demonstrates strong ownership mindset",
        ]}
        redFlags={["Could provide deeper technical rationale in architecture trade-offs"]}
        verdict="Proceed to Technical"
        recordingUrl={recordingUrl}
      />
    </main>
  );
}
