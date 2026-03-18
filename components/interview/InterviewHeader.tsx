"use client";

import { AlertCircle, Mic } from "lucide-react";
import { motion } from "framer-motion";
import Image from "next/image";
import type { InterviewHeaderProps } from "@/lib/interview-types";

/**
 * Interview session header with optional org branding (logo, name), connection status and mic level
 */
export function InterviewHeader({
  connectionStatus,
  micLevel,
  error,
  branding,
}: InterviewHeaderProps) {
  const primaryColor = branding?.primaryColor ?? "#5b72ff";
  const statusConfig = {
    connected: {
      bgClass: "bg-emerald-500/20",
      textClass: "text-emerald-300",
      dotClass: "bg-emerald-400",
      label: "AI Ready",
    },
    connecting: {
      bgClass: "bg-amber-500/20",
      textClass: "text-amber-300",
      dotClass: "animate-pulse bg-amber-400",
      label: "Connecting...",
    },
    error: {
      bgClass: "bg-red-500/20",
      textClass: "text-red-300",
      dotClass: "bg-red-400",
      label: "Connection Error",
    },
  };

  const config = statusConfig[connectionStatus];

  return (
    <header className="flex items-center justify-between gap-4 px-5 py-4 md:px-8">
      <div className="flex min-w-0 items-center gap-3">
        {branding?.logoUrl ? (
          <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded">
            <Image
              src={branding.logoUrl}
              alt=""
              width={32}
              height={32}
              className="object-contain"
              unoptimized
            />
          </div>
        ) : null}
        <p className="truncate text-sm font-medium tracking-wide text-white/90">
          {branding?.companyName ? `${branding.companyName} – Interview` : "AI Interview Session"}
        </p>
      </div>

      <div className="flex items-center gap-4">
        {/* Mic Level Indicator */}
        <div
          className="flex items-center gap-2"
          title="Microphone level indicator"
        >
          <Mic className="h-4 w-4 text-white/60" />
          <div className="h-2 w-16 overflow-hidden rounded-full bg-white/20">
            <motion.div
              className="h-full"
              style={{ backgroundColor: primaryColor }}
              animate={{ width: `${Math.round(micLevel * 100)}%` }}
              transition={{ duration: 0.1 }}
            />
          </div>
        </div>

        {/* Connection Status */}
        <div
          className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${config.bgClass} ${config.textClass}`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${connectionStatus === "connected" ? "" : config.dotClass}`}
            style={connectionStatus === "connected" ? { backgroundColor: primaryColor } : undefined}
          />
          {config.label}
        </div>

        {/* Error Indicator */}
        {error && (
          <div
            className="flex items-center gap-1.5 rounded-full bg-red-500/20 px-2.5 py-1 text-xs font-medium text-red-300"
            title={error.message}
          >
            <AlertCircle className="h-3.5 w-3.5" />
            Error
          </div>
        )}
      </div>
    </header>
  );
}
