import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

type GatewayInitBody = {
  magicToken?: string;
};

export async function POST(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseServiceKey) {
    return NextResponse.json(
      { error: "Supabase server configuration is missing" },
      { status: 500 },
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

  // Some projects use 'Live' instead of 'ACTIVE' in the enum.
  const isActive =
    data.status === "ACTIVE" || data.status === "Live";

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

