import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

const SESSION_TOKEN_COOKIE = "aihr_interview_session";
const rawSessionSecret = process.env.SESSION_TOKEN_SECRET;

if (!rawSessionSecret && process.env.NODE_ENV === "production") {
  throw new Error("SESSION_TOKEN_SECRET must be set in production");
}

const SESSION_TOKEN_SECRET =
  rawSessionSecret ?? "development-session-token-secret";

export type ValidationResult =
  | { valid: true; type: "recruiter"; userId: string; orgId: string }
  | { valid: true; type: "candidate"; interviewId: string; candidateId: string }
  | { valid: false; error: string; status: 401 | 403 };

export type RateLimitResult =
  | { allowed: true }
  | { allowed: false; error: string; retryAfter: number };

const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

function base64UrlEncode(str: string): string {
  return Buffer.from(str)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function base64UrlDecode(str: string): string {
  str = str.replace(/-/g, "+").replace(/_/g, "/");
  while (str.length % 4) str += "=";
  return Buffer.from(str, "base64").toString();
}

function createHmac(data: string, secret: string): string {
  const crypto = require("crypto");
  return crypto.createHmac("sha256", secret).update(data).digest("hex");
}

export function generateSessionToken(payload: {
  interviewId: string;
  candidateId: string;
  exp: number;
}): string {
  const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = base64UrlEncode(JSON.stringify(payload));
  const signature = createHmac(`${header}.${body}`, SESSION_TOKEN_SECRET);
  return `${header}.${body}.${signature}`;
}

export function verifySessionToken(token: string): {
  valid: true;
  payload: { interviewId: string; candidateId: string; exp: number };
} | { valid: false; error: string } {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) {
      return { valid: false, error: "Invalid token format" };
    }

    const [header, body, signature] = parts;
    const expectedSignature = createHmac(`${header}.${body}`, SESSION_TOKEN_SECRET);

    if (signature !== expectedSignature) {
      return { valid: false, error: "Invalid token signature" };
    }

    const payload = JSON.parse(base64UrlDecode(body)) as {
      interviewId: string;
      candidateId: string;
      exp: number;
    };

    if (Date.now() > payload.exp) {
      return { valid: false, error: "Token expired" };
    }

    return { valid: true, payload };
  } catch {
    return { valid: false, error: "Token verification failed" };
  }
}

export async function getSessionTokenFromCookies(): Promise<string | null> {
  try {
    const cookieStore = await cookies();
    return cookieStore.get(SESSION_TOKEN_COOKIE)?.value ?? null;
  } catch {
    return null;
  }
}

export async function setSessionTokenCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_TOKEN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 60 * 60 * 2, // 2 hours
    path: "/",
  });
}

export async function clearSessionTokenCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_TOKEN_COOKIE);
}

function getServiceRoleClient(): SupabaseClient {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error("Missing Supabase configuration");
  }

  return createClient(supabaseUrl, supabaseServiceKey, {
    auth: { persistSession: false },
  });
}

async function getAuthenticatedClient(): Promise<{
  client: SupabaseClient;
  userId: string | null;
}> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error("Missing Supabase configuration");
  }

  const cookieStore = await cookies();

  const client = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) =>
          cookieStore.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await client.auth.getUser();

  return { client, userId: user?.id ?? null };
}

export async function validateInterviewAccess(
  interviewId: string
): Promise<ValidationResult> {
  if (!interviewId || typeof interviewId !== "string") {
    return {
      valid: false,
      error: "Invalid interview ID",
      status: 401,
    };
  }

  // First, try to authenticate as a recruiter (dashboard user)
  try {
    const { client: authClient, userId } = await getAuthenticatedClient();

    if (userId) {
      // User is logged in - verify they belong to the org that owns this interview
      const { data: profile } = await authClient
        .from("profiles")
        .select("org_id")
        .eq("id", userId)
        .maybeSingle();

      if (profile?.org_id) {
        // Use service role to check interview ownership (RLS would block this)
        const serviceClient = getServiceRoleClient();

        const { data: interview } = await serviceClient
          .from("interviews")
          .select(`
            id,
            org_id,
            candidate_id,
            candidates!inner (
              org_id,
              job_id,
              jobs!inner (
                org_id
              )
            )
          `)
          .eq("id", interviewId)
          .is("deleted_at", null)
          .maybeSingle();

        if (!interview) {
          return {
            valid: false,
            error: "Interview not found",
            status: 403,
          };
        }

        // Check org ownership through candidates -> jobs -> org_id
        const candidate = (interview as any).candidates;
        const job = candidate?.jobs;
        const interviewOrgId = interview.org_id || candidate?.org_id || job?.org_id;

        if (interviewOrgId === profile.org_id) {
          return {
            valid: true,
            type: "recruiter",
            userId,
            orgId: profile.org_id,
          };
        }

        return {
          valid: false,
          error: "You do not have access to this interview",
          status: 403,
        };
      }
    }
  } catch {
    // Auth check failed, continue to candidate token check
  }

  // Second, try to authenticate as a candidate using session token
  const sessionToken = await getSessionTokenFromCookies();

  if (sessionToken) {
    const tokenResult = verifySessionToken(sessionToken);

    if (tokenResult.valid) {
      if (tokenResult.payload.interviewId === interviewId) {
        return {
          valid: true,
          type: "candidate",
          interviewId: tokenResult.payload.interviewId,
          candidateId: tokenResult.payload.candidateId,
        };
      }

      return {
        valid: false,
        error: "Session does not match requested interview",
        status: 403,
      };
    }
  }

  return {
    valid: false,
    error: "Authentication required",
    status: 401,
  };
}

export async function validateRecruiterAccess(
  interviewId: string
): Promise<ValidationResult> {
  const result = await validateInterviewAccess(interviewId);

  if (!result.valid) {
    return result;
  }

  if (result.type !== "recruiter") {
    return {
      valid: false,
      error: "Recruiter access required",
      status: 403,
    };
  }

  return result;
}

export async function validateCandidateAccess(
  interviewId: string
): Promise<ValidationResult> {
  const result = await validateInterviewAccess(interviewId);

  if (!result.valid) {
    return result;
  }

  if (result.type !== "candidate") {
    return {
      valid: false,
      error: "Candidate session required",
      status: 403,
    };
  }

  return result;
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  const record = rateLimitStore.get(key);

  if (!record || now > record.resetAt) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true };
  }

  if (record.count >= maxRequests) {
    const retryAfter = Math.ceil((record.resetAt - now) / 1000);
    return {
      allowed: false,
      error: "Too many requests. Please try again later.",
      retryAfter,
    };
  }

  record.count += 1;
  rateLimitStore.set(key, record);
  return { allowed: true };
}

export function getClientIP(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }

  const realIP = request.headers.get("x-real-ip");
  if (realIP) {
    return realIP;
  }

  return "unknown";
}

// Cleanup old rate limit entries periodically (every 5 minutes)
setInterval(() => {
  const now = Date.now();
  for (const [key, record] of rateLimitStore.entries()) {
    if (now > record.resetAt) {
      rateLimitStore.delete(key);
    }
  }
}, 5 * 60 * 1000);

export { getServiceRoleClient };
