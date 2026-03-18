import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { checkRateLimit, getClientIP } from "@/lib/security";

type GatewayInitBody = {
  magicToken?: string;
};

export async function POST(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseServiceKey) {
    return NextResponse.json(
      { error: "Server configuration error" },
      { status: 500 },
    );
  }

  // Rate limiting: 10 gateway-init attempts per minute per IP
  const clientIP = getClientIP(request);
  const rateLimitKey = `gateway-init:${clientIP}`;
  const rateLimitResult = checkRateLimit(rateLimitKey, 10, 60 * 1000); // 1 minute

  if (!rateLimitResult.allowed) {
    return NextResponse.json(
      { error: rateLimitResult.error },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimitResult.retryAfter) },
      },
    );
  }

  const body = (await request.json().catch(() => ({}))) as GatewayInitBody;
  const magicToken = body.magicToken?.trim();

  if (!magicToken) {
    return NextResponse.json(
      { error: "Missing magic link token." },
      { status: 400 },
    );
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey, {
    auth: { persistSession: false },
  });

  const { data, error } = await supabase
    .from("jobs")
    .select("id, title, status")
    .eq("magic_link_token", magicToken)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!data) {
    return NextResponse.json(
      { error: "This interview link is invalid." },
      { status: 404 },
    );
  }

  // Check if job status is active (using 'Live' as the canonical value)
  const isActive = data.status === "Live";

  if (!isActive) {
    return NextResponse.json(
      { error: "This interview is not currently active." },
      { status: 403 },
    );
  }

  return NextResponse.json({
    jobId: data.id,
    jobTitle: data.title ?? null,
  });
}

