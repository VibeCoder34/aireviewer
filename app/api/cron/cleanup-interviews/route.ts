import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { INTERVIEW_STATUS } from "@/lib/constants";

const STALE_THRESHOLD_HOURS = 1;

export async function GET(request: NextRequest) {
  // Verify cron secret to prevent unauthorized access
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;
  
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseServiceKey) {
    return NextResponse.json(
      { error: "Supabase server configuration is missing" },
      { status: 500 },
    );
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey, {
    auth: { persistSession: false },
  });

  // Calculate the cutoff time (1 hour ago)
  const cutoffTime = new Date();
  cutoffTime.setHours(cutoffTime.getHours() - STALE_THRESHOLD_HOURS);

  // Find and update all stale IN_PROGRESS interviews
  const { data: staleInterviews, error: selectError } = await supabase
    .from("interviews")
    .select("id")
    .eq("status", INTERVIEW_STATUS.IN_PROGRESS)
    .is("deleted_at", null)
    .lt("created_at", cutoffTime.toISOString());

  if (selectError) {
    return NextResponse.json(
      { error: selectError.message },
      { status: 500 },
    );
  }

  if (!staleInterviews || staleInterviews.length === 0) {
    return NextResponse.json({
      message: "No stale interviews found",
      cleaned: 0,
    });
  }

  const staleIds = staleInterviews.map((i) => i.id);

  const { error: updateError } = await supabase
    .from("interviews")
    .update({
      status: INTERVIEW_STATUS.EXPIRED,
      ended_at: new Date().toISOString(),
    })
    .in("id", staleIds)
    .is("deleted_at", null);

  if (updateError) {
    return NextResponse.json(
      { error: updateError.message },
      { status: 500 },
    );
  }

  return NextResponse.json({
    message: `Cleaned up ${staleIds.length} stale interview(s)`,
    cleaned: staleIds.length,
    interviewIds: staleIds,
  });
}

export async function POST(request: NextRequest) {
  return GET(request);
}
