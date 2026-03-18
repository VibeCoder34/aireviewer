import { NextRequest, NextResponse } from "next/server";
import { createClientServer } from "@/lib/supabase/server";

type BrandingSettings = {
  companyName: string;
  tagline: string;
  description: string;
  logoUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  website: string;
  linkedin: string;
  twitter: string;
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
      .select("id, name, settings, logo_url")
      .eq("id", profile.org_id)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!org) {
      return NextResponse.json({ error: "Organization not found" }, { status: 404 });
    }

    const settings = (org.settings ?? {}) as {
      branding?: Partial<BrandingSettings>;
    };

    let logoUrl: string | null = null;
    if (org.logo_url) {
      const { data: publicUrlData } = supabase.storage
        .from("logos")
        .getPublicUrl(org.logo_url);
      logoUrl = publicUrlData.publicUrl;
    }

    const branding: BrandingSettings = {
      companyName: org.name ?? "",
      tagline: settings.branding?.tagline ?? "",
      description: settings.branding?.description ?? "",
      logoUrl,
      primaryColor: settings.branding?.primaryColor ?? "#5b72ff",
      secondaryColor: settings.branding?.secondaryColor ?? "#1e293b",
      website: settings.branding?.website ?? "",
      linkedin: settings.branding?.linkedin ?? "",
      twitter: settings.branding?.twitter ?? "",
    };

    return NextResponse.json({ branding });
  } catch (error) {
    console.error("[Branding GET] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch branding" },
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

  const body = (await request.json().catch(() => ({}))) as Partial<BrandingSettings>;

  try {
    const { data: currentOrg, error: fetchError } = await supabase
      .from("organizations")
      .select("settings")
      .eq("id", profile.org_id)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json({ error: fetchError.message }, { status: 500 });
    }

    const currentSettings = (currentOrg?.settings ?? {}) as {
      branding?: Partial<BrandingSettings>;
      [key: string]: unknown;
    };

    const mergedSettings = {
      ...currentSettings,
      branding: {
        ...currentSettings.branding,
        tagline: body.tagline ?? currentSettings.branding?.tagline ?? "",
        description: body.description ?? currentSettings.branding?.description ?? "",
        primaryColor: body.primaryColor ?? currentSettings.branding?.primaryColor ?? "#5b72ff",
        secondaryColor: body.secondaryColor ?? currentSettings.branding?.secondaryColor ?? "#1e293b",
        website: body.website ?? currentSettings.branding?.website ?? "",
        linkedin: body.linkedin ?? currentSettings.branding?.linkedin ?? "",
        twitter: body.twitter ?? currentSettings.branding?.twitter ?? "",
      },
    };

    const updateData: { settings: typeof mergedSettings; name?: string } = {
      settings: mergedSettings,
    };

    if (body.companyName) {
      updateData.name = body.companyName;
    }

    const { error: updateError } = await supabase
      .from("organizations")
      .update(updateData)
      .eq("id", profile.org_id);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[Branding PATCH] Error:", error);
    return NextResponse.json(
      { error: "Failed to update branding" },
      { status: 500 },
    );
  }
}
