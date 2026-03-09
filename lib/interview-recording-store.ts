export type StoredInterviewRecording = {
  interviewId: string;
  url: string;
  mimeType: string;
  createdAt: string;
};

const recordingStore = new Map<string, StoredInterviewRecording>();

export async function uploadInterviewRecording({
  interviewId,
  blob,
}: {
  interviewId: string;
  blob: Blob;
}): Promise<StoredInterviewRecording> {
  const url = URL.createObjectURL(blob);
  const payload: StoredInterviewRecording = {
    interviewId,
    url,
    mimeType: blob.type || "video/webm",
    createdAt: new Date().toISOString(),
  };

  // Mock upload layer. Replace this function with Supabase/S3 upload later.
  recordingStore.set(interviewId, payload);
  return payload;
}

export function getInterviewRecording(interviewId: string): StoredInterviewRecording | null {
  return recordingStore.get(interviewId) ?? null;
}
