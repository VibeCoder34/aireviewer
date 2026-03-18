"use client";

import { useCallback, useRef, useState } from "react";
import type { UseInterviewAudioOptions, UseInterviewAudioReturn } from "@/lib/interview-types";

const DEFAULT_SAMPLE_RATE = 24000;

/**
 * Hook to manage AI audio output playback
 * Handles AudioContext creation, PCM to Float32 conversion, and queued playback
 */
export function useInterviewAudio(
  options: UseInterviewAudioOptions = {}
): UseInterviewAudioReturn {
  const { sampleRate = DEFAULT_SAMPLE_RATE } = options;

  const [isPlaying, setIsPlaying] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  const getAudioContext = useCallback((): AudioContext => {
    if (!audioContextRef.current) {
      audioContextRef.current = new AudioContext({ sampleRate });
    }
    return audioContextRef.current;
  }, [sampleRate]);

  const playAudioChunk = useCallback(
    (pcmInt16: Int16Array) => {
      if (pcmInt16.length === 0) return;

      try {
        const ctx = getAudioContext();

        // Convert Int16 PCM to Float32
        const float32 = new Float32Array(pcmInt16.length);
        for (let i = 0; i < pcmInt16.length; i++) {
          float32[i] = pcmInt16[i] / 32768;
        }

        // Create audio buffer
        const buffer = ctx.createBuffer(1, float32.length, sampleRate);
        buffer.copyToChannel(float32, 0);

        // Create and configure source
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);

        // Queue playback
        const now = ctx.currentTime;
        const startTime = Math.max(now, nextStartTimeRef.current);

        source.start(startTime);
        source.stop(startTime + buffer.duration);
        nextStartTimeRef.current = startTime + buffer.duration;

        // Track active sources
        activeSourcesRef.current.add(source);
        setIsPlaying(true);

        source.onended = () => {
          activeSourcesRef.current.delete(source);
          if (activeSourcesRef.current.size === 0) {
            setIsPlaying(false);
          }
        };

        // Resume context if suspended (browser autoplay policy)
        if (ctx.state === "suspended") {
          void ctx.resume();
        }
      } catch (error) {
        console.error("[useInterviewAudio] Playback error:", error);
      }
    },
    [getAudioContext, sampleRate]
  );

  const stopPlayback = useCallback(() => {
    // Stop all active sources
    activeSourcesRef.current.forEach((source) => {
      try {
        source.stop();
      } catch {
        // Source may already be stopped
      }
    });
    activeSourcesRef.current.clear();
    nextStartTimeRef.current = 0;
    setIsPlaying(false);

    // Close and recreate context
    if (audioContextRef.current) {
      void audioContextRef.current.close();
      audioContextRef.current = null;
    }
  }, []);

  return {
    playAudioChunk,
    stopPlayback,
    isPlaying,
  };
}
