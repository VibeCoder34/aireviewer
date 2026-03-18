import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { checkRateLimit, getClientIP } from "@/lib/security";

export type PublicBranding = {
  companyName: string;
  logoUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  tagline: string;
};

/**
 * Public branding endpoint for the candidate interview experience.
 * Call with interview_id (resolves org from interview) or org_id.
 * No auth required; rate-limited by IP.
 */
export async function GET(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey) {
    return NextResponse.json(
      { error: "Server configuration error" },
      { status: 500 },
    );
  }

  const clientIP = getClientIP(request);
  const rateLimitKey = `branding-public:${clientIP}`;
  const rateLimitResult = checkRateLimit(rateLimitKey, 60, 60 * 1000); // 60 req/min per IP

  if (!rateLimitResult.allowed) {
    return NextResponse.json(
      { error: rateLimitResult.error },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimitResult.retryAfter) },
      },
    );
  }

  const { searchParams } = new URL(request.url);
  const interviewId = searchParams.get("interview_id")?.trim();
  const orgIdParam = searchParams.get("org_id")?.trim();

  let orgId: string | null = null;

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false },
  });

  if (interviewId) {
    const { data: interview, error: interviewError } = await supabase
      .from("interviews")
      .select("id, org_id")
      .eq("id", interviewId)
      .is("deleted_at", null)
      .maybeSingle();

    if (interviewError) {
      return NextResponse.json(
        { error: interviewError.message },
        { status: 500 },
      );
    }
    if (interview?.org_id) orgId = interview.org_id;
  }

  if (!orgId && orgIdParam) orgId = orgIdParam;

  if (!orgId) {
    return NextResponse.json(
      { error: "Missing or invalid interview_id or org_id" },
      { status: 400 },
    );
  }

  try {
    const { data: org, error: orgError } = await supabase
      .from("organizations")
      .select("id, name, settings, logo_url")
      .eq("id", orgId)
      .is("deleted_at", null)
      .maybeSingle();

    if (orgError) {
      return NextResponse.json(
        { error: orgError.message },
        { status: 500 },
      );
    }

    if (!org) {
      return NextResponse.json(
        { error: "Organization not found" },
        { status: 404 },
      );
    }

    const settings = (org.settings ?? {}) as {
      branding?: {
        primaryColor?: string;
        secondaryColor?: string;
        tagline?: string;
      };
    };

    let logoUrl: string | null = null;
    if (org.logo_url) {
      const { data: publicUrlData } = supabase.storage
        .from("logos")
        .getPublicUrl(org.logo_url);
      logoUrl = publicUrlData.publicUrl;
    }

    const branding: PublicBranding = {
      companyName: org.name ?? "",
      logoUrl,
      primaryColor: settings.branding?.primaryColor ?? "#5b72ff",
      secondaryColor: settings.branding?.secondaryColor ?? "#1e293b",
      tagline: settings.branding?.tagline ?? "",
    };

    return NextResponse.json({ branding });
  } catch (err) {
    console.error("[Branding Public] Error:", err);
    return NextResponse.json(
      { error: "Failed to fetch branding" },
      { status: 500 },
    );
  }
}
