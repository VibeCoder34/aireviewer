"use client";

import {
  Briefcase,
  LayoutDashboard,
  LogOut,
  Settings,
  Users,
  UserCircle2,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { createClientBrowser } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
};

const navItems: NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/jobs", label: "Jobs", icon: Briefcase },
  { href: "/candidates", label: "Candidates", icon: Users },
  { href: "/settings", label: "Settings", icon: Settings },
];

type AppSidebarProps = {
  fullName: string;
  email: string;
};

export function AppSidebar({ fullName, email }: AppSidebarProps) {
  const pathname = usePathname();

  const handleSignOut = async () => {
    try {
      const supabase = createClientBrowser();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      window.location.href = "/login";
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not sign out.");
    }
  };

  return (
    <aside className="sticky top-0 hidden h-screen w-20 shrink-0 border-r border-border bg-card lg:block xl:w-64">
      <div className="flex h-full flex-col">
        <div className="border-b border-border px-3 py-4 xl:px-5">
          <p className="text-center text-sm font-semibold tracking-tight xl:text-left">
            AIHR
          </p>
          <p className="mt-0.5 hidden text-xs text-muted-foreground xl:block">
            Enterprise Recruiting
          </p>
        </div>

        <nav className="flex-1 space-y-1 p-2 xl:p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                  isActive && "bg-accent text-accent-foreground",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="hidden xl:inline">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border p-3">
          <div className="flex items-center gap-3 rounded-lg bg-background/70 px-3 py-2">
            <UserCircle2 className="h-7 w-7 shrink-0 text-primary" />
            <div className="hidden min-w-0 xl:block">
              <p className="truncate text-sm font-medium">{fullName}</p>
              <p className="truncate text-xs text-muted-foreground">{email}</p>
            </div>
          </div>

          <Button
            type="button"
            variant="ghost"
            className="mt-2 w-full justify-start transition-transform duration-200 hover:scale-[1.02] active:scale-[0.98]"
            onClick={handleSignOut}
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden xl:inline">Sign out</span>
          </Button>
        </div>
      </div>
    </aside>
  );
}
