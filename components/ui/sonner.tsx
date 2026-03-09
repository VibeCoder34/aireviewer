"use client";

import { Toaster as Sonner } from "sonner";

export function Toaster() {
  return (
    <Sonner
      richColors
      position="top-right"
      toastOptions={{
        classNames: {
          toast: "!border-border !bg-card !text-card-foreground",
          description: "!text-muted-foreground",
        },
      }}
    />
  );
}
