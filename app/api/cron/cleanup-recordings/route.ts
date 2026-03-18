import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const RECORDING_RETENTION_DAYS = parseInt(
  process.env.RECORDING_RETENTION_DAYS || "30",
  10
);

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseServiceKey) {
    return NextResponse.json(
      { error: "Missing Supabase configuration" },
      { status: 500 }
    );
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey, {
    auth: { persistSession: false },
  });

  try {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - RECORDING_RETENTION_DAYS);
    const cutoffISO = cutoffDate.toISOString();

    const { data: oldInterviews, error: fetchError } = await supabase
      .from("interviews")
      .select("id, recording_url, created_at")
      .not("recording_url", "is", null)
      .is("deleted_at", null)
      .lt("created_at", cutoffISO);

    if (fetchError) {
      console.error("[Cleanup Recordings] Fetch error:", fetchError);
      return NextResponse.json(
        { error: "Failed to fetch old interviews" },
        { status: 500 }
      );
    }

    if (!oldInterviews || oldInterviews.length === 0) {
      return NextResponse.json({
        success: true,
        message: "No recordings to clean up",
        deletedCount: 0,
        retentionDays: RECORDING_RETENTION_DAYS,
      });
    }

    const recordingPaths = oldInterviews
      .map((i) => i.recording_url)
      .filter((url): url is string => Boolean(url));

    let storageDeletedCount = 0;

    if (recordingPaths.length > 0) {
      const { data: deleteResult, error: storageError } = await supabase.storage
        .from("recordings")
        .remove(recordingPaths);

      if (storageError) {
        console.error("[Cleanup Recordings] Storage error:", storageError);
      } else {
        storageDeletedCount = deleteResult?.length ?? 0;
      }
    }

    const interviewIds = oldInterviews.map((i) => i.id);
    const { error: updateError } = await supabase
      .from("interviews")
      .update({ recording_url: null })
      .in("id", interviewIds)
      .is("deleted_at", null);

    if (updateError) {
      console.error("[Cleanup Recordings] Update error:", updateError);
    }

    console.log(
      `[Cleanup Recordings] Deleted ${storageDeletedCount} recordings older than ${RECORDING_RETENTION_DAYS} days`
    );

    return NextResponse.json({
      success: true,
      message: `Cleaned up ${storageDeletedCount} recordings`,
      deletedCount: storageDeletedCount,
      interviewsProcessed: oldInterviews.length,
      retentionDays: RECORDING_RETENTION_DAYS,
      cutoffDate: cutoffISO,
    });
  } catch (error) {
    console.error("[Cleanup Recordings] Error:", error);
    return NextResponse.json(
      { error: "Cleanup failed" },
      { status: 500 }
    );
  }
}
