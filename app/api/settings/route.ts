import { NextRequest, NextResponse } from "next/server";
import { createClientServer } from "@/lib/supabase/server";

type OrganizationSettings = {
  ai?: {
    voice?: "neutral" | "male" | "female";
    difficulty?: number;
    customGreeting?: string;
  };
  branding?: {
    color?: string;
  };
  notifications?: {
    emailEnabled?: boolean;
  };
  emailTemplates?: {
    welcome?: { enabled: boolean; subject: string; body: string };
    completion?: { enabled: boolean; subject: string; body: string };
    statusUpdate?: { enabled: boolean; subject: string; body: string };
  };
};

export async function GET() {
  const supabase = await createClientServer();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("org_id")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.org_id) {
    return NextResponse.json({ error: "No organization found" }, { status: 403 });
  }

  try {
    const { data: org, error } = await supabase
      .from("organizations")
      .select("id, name, settings")
      .eq("id", profile.org_id)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!org) {
      return NextResponse.json({ error: "Organization not found" }, { status: 404 });
    }

    const settings = (org.settings ?? {}) as OrganizationSettings;

    const defaultSettings: OrganizationSettings = {
      ai: {
        voice: settings.ai?.voice ?? "neutral",
        difficulty: settings.ai?.difficulty ?? 6,
        customGreeting: settings.ai?.customGreeting ?? "Welcome to AIHR. I will guide you through a structured interview for this role.",
      },
      branding: {
        color: settings.branding?.color ?? "#5b72ff",
      },
      notifications: {
        emailEnabled: settings.notifications?.emailEnabled ?? true,
      },
      emailTemplates: settings.emailTemplates ?? {
        welcome: {
          enabled: true,
          subject: "Welcome to the interview process at {{company_name}}",
          body: "Hi {{candidate_name}},\n\nThank you for your interest in the {{job_title}} role at {{company_name}}.\n\nBest regards,\nThe Talent Team",
        },
        completion: {
          enabled: true,
          subject: "Thanks for completing your {{job_title}} interview",
          body: "Hi {{candidate_name}},\n\nThank you for completing your interview for the {{job_title}} position at {{company_name}}.\n\nBest regards,\nThe Talent Team",
        },
        statusUpdate: {
          enabled: true,
          subject: "Update on your {{job_title}} application",
          body: "Hi {{candidate_name}},\n\nWe wanted to share an update regarding your {{job_title}} application at {{company_name}}.\n\nBest regards,\nThe Talent Team",
        },
      },
    };

    return NextResponse.json({
      organizationName: org.name,
      settings: defaultSettings,
    });
  } catch (error) {
    console.error("[Settings GET] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch settings" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  const supabase = await createClientServer();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("org_id")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.org_id) {
    return NextResponse.json({ error: "No organization found" }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    organizationName?: string;
    settings?: Partial<OrganizationSettings>;
  };

  try {
    const { data: currentOrg, error: fetchError } = await supabase
      .from("organizations")
      .select("settings")
      .eq("id", profile.org_id)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json({ error: fetchError.message }, { status: 500 });
    }

    const currentSettings = (currentOrg?.settings ?? {}) as OrganizationSettings;

    const mergedSettings: OrganizationSettings = {
      ai: {
        ...currentSettings.ai,
        ...body.settings?.ai,
      },
      branding: {
        ...currentSettings.branding,
        ...body.settings?.branding,
      },
      notifications: {
        ...currentSettings.notifications,
        ...body.settings?.notifications,
      },
      emailTemplates: {
        ...currentSettings.emailTemplates,
        ...body.settings?.emailTemplates,
      },
    };

    const updateData: { settings: OrganizationSettings; name?: string } = {
      settings: mergedSettings,
    };

    if (body.organizationName) {
      updateData.name = body.organizationName;
    }

    const { error: updateError } = await supabase
      .from("organizations")
      .update(updateData)
      .eq("id", profile.org_id);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, settings: mergedSettings });
  } catch (error) {
    console.error("[Settings PATCH] Error:", error);
    return NextResponse.json(
      { error: "Failed to update settings" },
      { status: 500 },
    );
  }
}
