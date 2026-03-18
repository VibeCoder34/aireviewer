import { Readable } from "node:stream";
import { NextRequest, NextResponse } from "next/server";
import busboy from "busboy";
import {
  validateInterviewAccess,
  getServiceRoleClient,
} from "@/lib/security";

export const runtime = "nodejs";

function json500(error: string, details?: string) {
  return NextResponse.json(
    { error, ...(details ? { details } : {}) },
    { status: 500 },
  );
}

/** Parse multipart body with busboy (no 1MB FormData limit). */
async function parseMultipart(request: NextRequest): Promise<{
  interviewId: string;
  buffer: Buffer;
  mimeType: string;
  filename: string;
}> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.includes("multipart/form-data")) {
    throw new Error("Content-Type must be multipart/form-data");
  }

  return new Promise((resolve, reject) => {
    let interviewId = "";
    const chunks: Buffer[] = [];
    let mimeType = "video/webm";
    let filename = "recording.webm";

    const bb = busboy({
      headers: { "content-type": contentType },
      limits: { fileSize: 100 * 1024 * 1024 }, // 100MB
    });

    bb.on("field", (name, value) => {
      if (name === "interviewId") interviewId = String(value).trim();
    });

    bb.on("file", (name, stream, info) => {
      if (name !== "recording") {
        stream.resume();
        return;
      }
      const { mimeType: mt, filename: fn } = info;
      if (mt) mimeType = mt;
      if (fn) filename = fn;
      stream.on("data", (chunk: Buffer) => chunks.push(chunk));
      stream.on("error", reject);
      stream.on("end", () => {});
    });

    bb.on("close", () => {
      resolve({
        interviewId,
        buffer: Buffer.concat(chunks),
        mimeType,
        filename,
      });
    });
    bb.on("error", reject);

    const body = request.body;
    if (!body) {
      reject(new Error("Request body is null"));
      return;
    }
    Readable.fromWeb(body as import("node:stream").web.ReadableStream).pipe(bb);
  });
}

export async function POST(request: NextRequest) {
  try {
    const { interviewId, buffer, mimeType, filename } = await parseMultipart(request);

    if (!interviewId) {
      return NextResponse.json(
        { error: "Missing interviewId" },
        { status: 400 },
      );
    }

    if (buffer.length === 0) {
      return NextResponse.json(
        { error: "Missing recording file" },
        { status: 400 },
      );
    }

    // Validate access - either recruiter or candidate with valid session
    const authResult = await validateInterviewAccess(interviewId);

    if (!authResult.valid) {
      return NextResponse.json(
        { error: authResult.error },
        { status: authResult.status },
      );
    }

    const supabase = getServiceRoleClient();

    // Ensure the interview exists before storing media
    const { data: interview, error: interviewError } = await supabase
      .from("interviews")
      .select("id")
      .eq("id", interviewId)
      .is("deleted_at", null)
      .maybeSingle();

    if (interviewError) {
      console.error("[Recording] Database error:", interviewError);
      return NextResponse.json(
        { error: "Failed to verify interview", details: interviewError.message },
        { status: 500 },
      );
    }

    if (!interview) {
      return NextResponse.json(
        { error: "Interview not found" },
        { status: 404 },
      );
    }

    const objectPath = `interview-${interviewId}/${Date.now()}.${extension}`;

    // Check if bucket exists, create if not
    const { data: buckets } = await supabase.storage.listBuckets();
    const bucketExists = buckets?.some(b => b.name === "recordings");

    if (!bucketExists) {
      console.log("[Recording] Creating recordings bucket...");
      const { error: createBucketError } = await supabase.storage.createBucket("recordings", {
        public: false,
        fileSizeLimit: 104857600, // 100MB
        allowedMimeTypes: ["video/webm", "video/mp4", "audio/webm", "audio/mp4"],
      });

      if (createBucketError) {
        console.error("[Recording] Failed to create bucket:", createBucketError);
        return NextResponse.json(
          { error: "Storage not configured", details: createBucketError.message },
          { status: 500 },
        );
      }
    }

    const uploadResult = await supabase.storage
      .from("recordings")
      .upload(objectPath, buffer, {
        contentType: mimeType || "video/webm",
        upsert: false,
      });

    if (uploadResult.error) {
      console.error("[Recording] Upload error:", uploadResult.error);
      return NextResponse.json(
        { error: "Could not store interview recording", details: uploadResult.error.message },
        { status: 500 },
      );
    }

    const { error: updateError } = await supabase
      .from("interviews")
      .update({
        recording_url: objectPath,
      })
      .eq("id", interviewId)
      .is("deleted_at", null);

    if (updateError) {
      console.error("[Recording] Update error:", updateError);
      return NextResponse.json(
        { error: "Failed to update interview record", details: updateError.message },
        { status: 500 },
      );
    }

    const { data: signedUrlData, error: signedUrlError } = await supabase.storage
      .from("recordings")
      .createSignedUrl(objectPath, 60 * 60); // 1 hour

    if (signedUrlError) {
      console.error("[Recording] Signed URL error:", signedUrlError);
      return NextResponse.json(
        { error: "Failed to generate recording URL", details: signedUrlError.message },
        { status: 500 },
      );
    }

    return NextResponse.json({
      url: signedUrlData?.signedUrl ?? null,
      path: objectPath,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[Recording] Unexpected error:", err);
    return json500("An unexpected error occurred", message);
  }
}

