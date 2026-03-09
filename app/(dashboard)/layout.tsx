import type { ReactNode } from "react";
import { redirect } from "next/navigation";

import { AppSidebar } from "@/components/layout/AppSidebar";
import { createClientServer } from "@/lib/supabase/server";

export default async function ProtectedLayout({ children }: { children: ReactNode }) {
  const supabase = await createClientServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, org_id")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.org_id) {
    redirect("/login?error=unauthorized");
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="flex w-full">
        <AppSidebar
          fullName={
            profile.full_name ??
            (user.user_metadata?.full_name as string | undefined) ??
            (user.user_metadata?.name as string | undefined) ??
            "Recruiter"
          }
          email={user.email ?? ""}
        />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
