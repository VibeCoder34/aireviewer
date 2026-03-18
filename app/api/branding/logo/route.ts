import { NextRequest, NextResponse } from "next/server";
import { createClientServer } from "@/lib/supabase/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: NextRequest) {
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

  const formData = await request.formData();
  const logoFile = formData.get("logo") as File | null;

  if (!logoFile) {
    return NextResponse.json({ error: "No logo file provided" }, { status: 400 });
  }

  const allowedTypes = ["image/png", "image/jpeg", "image/jpg", "image/svg+xml", "image/webp"];
  if (!allowedTypes.includes(logoFile.type)) {
    return NextResponse.json(
      { error: "Invalid file type. Allowed: PNG, JPG, SVG, WebP" },
      { status: 400 },
    );
  }

  const maxSize = 5 * 1024 * 1024; // 5MB
  if (logoFile.size > maxSize) {
    return NextResponse.json(
      { error: "File too large. Maximum size is 5MB" },
      { status: 400 },
    );
  }

  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !supabaseServiceKey) {
      return NextResponse.json(
        { error: "Storage configuration missing" },
        { status: 500 },
      );
    }

    const serviceClient = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false },
    });

    const { data: currentOrg } = await serviceClient
      .from("organizations")
      .select("logo_url")
      .eq("id", profile.org_id)
      .maybeSingle();

    if (currentOrg?.logo_url) {
      await serviceClient.storage
        .from("logos")
        .remove([currentOrg.logo_url]);
    }

    const arrayBuffer = await logoFile.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const extension = logoFile.name.split(".").pop() || "png";
    const objectPath = `${profile.org_id}/logo-${Date.now()}.${extension}`;

    const { error: uploadError } = await serviceClient.storage
      .from("logos")
      .upload(objectPath, buffer, {
        contentType: logoFile.type,
        upsert: false,
      });

    if (uploadError) {
      console.error("[Logo Upload] Storage error:", uploadError);
      return NextResponse.json(
        { error: "Failed to upload logo", details: uploadError.message },
        { status: 500 },
      );
    }

    const { error: updateError } = await serviceClient
      .from("organizations")
      .update({ logo_url: objectPath })
      .eq("id", profile.org_id);

    if (updateError) {
      console.error("[Logo Upload] Database error:", updateError);
      await serviceClient.storage.from("logos").remove([objectPath]);
      return NextResponse.json(
        { error: "Failed to save logo reference" },
        { status: 500 },
      );
    }

    const { data: publicUrlData } = serviceClient.storage
      .from("logos")
      .getPublicUrl(objectPath);

    return NextResponse.json({
      success: true,
      logoUrl: publicUrlData.publicUrl,
      path: objectPath,
    });
  } catch (error) {
    console.error("[Logo Upload] Error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred" },
      { status: 500 },
    );
  }
}

export async function DELETE() {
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
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !supabaseServiceKey) {
      return NextResponse.json(
        { error: "Storage configuration missing" },
        { status: 500 },
      );
    }

    const serviceClient = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false },
    });

    const { data: currentOrg } = await serviceClient
      .from("organizations")
      .select("logo_url")
      .eq("id", profile.org_id)
      .maybeSingle();

    if (currentOrg?.logo_url) {
      await serviceClient.storage
        .from("logos")
        .remove([currentOrg.logo_url]);
    }

    const { error: updateError } = await serviceClient
      .from("organizations")
      .update({ logo_url: null })
      .eq("id", profile.org_id);

    if (updateError) {
      return NextResponse.json(
        { error: "Failed to remove logo reference" },
        { status: 500 },
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[Logo Delete] Error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred" },
      { status: 500 },
    );
  }
}
