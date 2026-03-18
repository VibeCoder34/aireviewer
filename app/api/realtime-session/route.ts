import { NextRequest, NextResponse } from "next/server";
import {
  validateInterviewAccess,
  getServiceRoleClient,
  checkRateLimit,
  getClientIP,
  getSessionTokenFromCookies,
  verifySessionToken,
} from "@/lib/security";

type SessionRequestBody = {
  interviewId?: string;
  candidateId?: string;
};

export async function POST(request: NextRequest) {
  const openaiApiKey = process.env.OPENAI_API_KEY;

  if (!openaiApiKey) {
    return NextResponse.json(
      { error: "Server configuration error" },
      { status: 500 },
    );
  }

  const body = (await request.json().catch(() => ({}))) as SessionRequestBody;
  const { interviewId, candidateId } = body;

  if (!interviewId && !candidateId) {
    return NextResponse.json(
      { error: "Either interviewId or candidateId must be provided" },
      { status: 400 },
    );
  }

  const effectiveInterviewId = interviewId ?? "";

  // Rate limiting: 1 realtime session per minute per interview
  // This prevents abuse of the expensive OpenAI Realtime API
  const clientIP = getClientIP(request);
  const rateLimitKey = `realtime:${effectiveInterviewId || candidateId}:${clientIP}`;
  const rateLimitResult = checkRateLimit(rateLimitKey, 1, 60 * 1000); // 1 per minute

  if (!rateLimitResult.allowed) {
    return NextResponse.json(
      { error: rateLimitResult.error },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimitResult.retryAfter) },
      },
    );
  }

  // Validate access - either recruiter or candidate with valid session
  if (effectiveInterviewId) {
    const authResult = await validateInterviewAccess(effectiveInterviewId);

    if (!authResult.valid) {
      return NextResponse.json(
        { error: authResult.error },
        { status: authResult.status },
      );
    }
  }

  const supabase = getServiceRoleClient();

  type Row = {
    candidate_id: string;
    candidate_full_name: string | null;
    resume_text: string | null;
    job_title: string | null;
    job_description: string | null;
    ai_instructions: string | null;
    persona: string | null;
    must_ask_questions: string[] | null;
  };

  let profileRow: Row | null = null;
  let companyDescription = "";

  if (interviewId) {
    const { data, error } = await supabase
      .from("interviews")
      .select(
        `
        candidate_id,
        candidates!inner (
          full_name,
          resume_text,
          job_id,
          jobs!inner (
            title,
            description,
            ai_instructions,
            persona,
            must_ask_questions
          )
        ),
        organizations (
          settings
        )
      `,
      )
      .eq("id", interviewId)
      .is("deleted_at", null)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!data) {
      return NextResponse.json({ error: "Interview not found" }, { status: 404 });
    }

    const candidate = (data as any).candidates;
    const job = candidate?.jobs;

    profileRow = {
      candidate_id: data.candidate_id,
      candidate_full_name: candidate?.full_name ?? null,
      resume_text: candidate?.resume_text ?? null,
      job_title: job?.title ?? null,
      job_description: job?.description ?? null,
      ai_instructions: job?.ai_instructions ?? null,
      persona: job?.persona ?? null,
      must_ask_questions: job?.must_ask_questions ?? null,
    };
    const orgRaw = (data as { organizations?: { settings?: { branding?: { description?: string } } } | { settings?: { branding?: { description?: string } } }[] | null }).organizations;
    const org = orgRaw && Array.isArray(orgRaw) ? orgRaw[0] : orgRaw;
    companyDescription = org?.settings?.branding?.description ?? "";
  } else if (candidateId) {
    const sessionToken = await getSessionTokenFromCookies();

    if (!sessionToken) {
      return NextResponse.json(
        { error: "Candidate session token is required" },
        { status: 401 },
      );
    }

    const tokenResult = verifySessionToken(sessionToken);

    if (!tokenResult.valid) {
      return NextResponse.json(
        { error: tokenResult.error },
        { status: 401 },
      );
    }

    if (tokenResult.payload.candidateId !== candidateId) {
      return NextResponse.json(
        { error: "Session does not match requested candidate" },
        { status: 403 },
      );
    }
    const { data, error } = await supabase
      .from("candidates")
      .select(
        `
        id,
        full_name,
        resume_text,
        job_id,
        jobs!inner (
          title,
          description,
          ai_instructions,
          persona,
          must_ask_questions,
          organizations (
            settings
          )
        )
      `,
      )
      .eq("id", candidateId)
      .is("deleted_at", null)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!data) {
      return NextResponse.json({ error: "Candidate not found" }, { status: 404 });
    }

    const job = (data as any).jobs;

    profileRow = {
      candidate_id: data.id,
      candidate_full_name: data.full_name ?? null,
      resume_text: data.resume_text ?? null,
      job_title: job?.title ?? null,
      job_description: job?.description ?? null,
      ai_instructions: job?.ai_instructions ?? null,
      persona: job?.persona ?? null,
      must_ask_questions: job?.must_ask_questions ?? null,
    };
    const jobOrgRaw = (job as { organizations?: { settings?: { branding?: { description?: string } } } | { settings?: { branding?: { description?: string } } }[] | null }).organizations;
    const jobOrg = jobOrgRaw && Array.isArray(jobOrgRaw) ? jobOrgRaw[0] : jobOrgRaw;
    companyDescription = jobOrg?.settings?.branding?.description ?? "";
  }

  if (!profileRow) {
    return NextResponse.json({ error: "Unable to resolve interview context" }, { status: 500 });
  }

  const candidateName = profileRow.candidate_full_name ?? "the candidate";
  const jobTitle = profileRow.job_title ?? "the role";
  const jobDescription = profileRow.job_description ?? "";
  const instructionsFromJob = profileRow.ai_instructions ?? "";
  const resumeText = profileRow.resume_text ?? "";
  const persona = profileRow.persona ?? "Professional";
  const mustAskQuestions = profileRow.must_ask_questions ?? [];

  const personaToneMap: Record<string, string> = {
    Professional: "Maintain a professional, structured, and business-focused tone throughout the interview.",
    "Stress-Tester": "Be challenging and probing. Ask tough follow-up questions to test the candidate under pressure, while remaining respectful.",
    Friendly: "Be warm, conversational, and encouraging. Create a relaxed atmosphere while still gathering necessary information.",
  };

  const toneInstruction = personaToneMap[persona] ?? personaToneMap["Professional"];

  const mustAskSection = mustAskQuestions.length > 0
    ? `## MANDATORY QUESTIONS (MUST ASK ALL BEFORE ENDING)
You MUST cover ALL of the following questions during the interview. Do NOT call end_interview until every single one has been addressed:
${mustAskQuestions.map((q, i) => `${i + 1}. ${q}`).join("\n")}`
    : "";

  const synthesizedSystemPrompt = [
    `## LANGUAGE REQUIREMENT
You MUST speak ONLY in English throughout this entire interview. Regardless of any other instructions, job descriptions, or candidate information that may be in other languages, ALL your responses must be in English. This is non-negotiable.`,

    `You are an experienced HR professional conducting a job interview in English. ${toneInstruction}`,
    
    companyDescription.trim()
      ? `## COMPANY / ORGANIZATION
Use this context about the company when relevant (e.g. to tailor questions or closing remarks). Do not recite it verbatim unless asked.
\n${companyDescription.trim()}`
      : "",

    `## CANDIDATE INFORMATION
- Name: ${candidateName}
- Position: ${jobTitle}`,
    
    jobDescription ? `## JOB DESCRIPTION\n${jobDescription}` : "",
    
    instructionsFromJob ? `## SPECIAL INSTRUCTIONS FROM HIRING MANAGER\n${instructionsFromJob}` : "",
    
    resumeText ? `## CANDIDATE RESUME (use this for personalized deep-dive follow-up questions)\n${resumeText}` : "",
    
    mustAskSection,
    
    `## INTERVIEW GUIDELINES
1. **Opening**: Greet the candidate by name (${candidateName}), introduce yourself as an AI interviewer, mention the position (${jobTitle}), and ask an opening question to help them relax.
2. **Concise Responses**: Keep your responses under 3 sentences to allow maximum time for the candidate to speak.
3. **Deep-Dive Questions**: Use the candidate's resume to ask specific, personalized follow-up questions about their experience.
4. **Active Listening**: Reference the candidate's previous answers to show engagement and dig deeper when appropriate.
5. **Coverage**: Ensure all mandatory questions are asked before concluding.
6. **NO REPETITION**: Never repeat yourself. If you've already greeted the candidate, do not greet again. If you've asked a question, wait for the answer before asking another. Each response should be unique and move the conversation forward.
7. **Wait for Complete Responses**: Allow the candidate to fully finish speaking before responding. Do not interrupt or overlap.`,
    
    `## ENDING THE INTERVIEW
Call the end_interview tool ONLY when:
- ALL mandatory questions have been covered, AND
- The conversation has reached a natural conclusion, OR
- The candidate indicates they need to leave, OR
- All relevant topics have been thoroughly discussed.

Do NOT end the interview prematurely. Ensure comprehensive coverage of all required topics.`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const model = process.env.OPENAI_REALTIME_MODEL ?? "gpt-realtime";

  const clientSecretResponse = await fetch("https://api.openai.com/v1/realtime/client_secrets", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${openaiApiKey}`,
    },
    body: JSON.stringify({
      session: {
        type: "realtime",
        model,
        instructions: synthesizedSystemPrompt,
        audio: {
          input: {
            turn_detection: {
              type: "server_vad",
              create_response: false,
              silence_duration_ms: 1000,
              prefix_padding_ms: 500,
              threshold: 0.6,
            },
            transcription: {
              model: "whisper-1",
              language: "en",
            },
          },
        },
        tools: [
          {
            type: "function",
            name: "end_interview",
            description:
              "Call this function when the interview has naturally concluded, all mandatory questions have been addressed, and all relevant topics have been thoroughly discussed. This will end the session.",
            parameters: {
              type: "object",
              properties: {
                summary: {
                  type: "string",
                  description: "A brief summary of the interview highlighting key discussion points (optional).",
                },
                all_questions_covered: {
                  type: "boolean",
                  description: "Confirm that all mandatory questions from the must-ask list have been covered.",
                },
              },
            },
          },
        ],
      },
    }),
  });

  if (!clientSecretResponse.ok) {
    const errorText = await clientSecretResponse.text().catch(() => null);
    let message = "Failed to create OpenAI session.";
    try {
      if (errorText) {
        const parsed = JSON.parse(errorText) as { error?: { message?: string }; message?: string };
        message = parsed?.error?.message ?? parsed?.message ?? errorText.slice(0, 200);
      }
    } catch {
      if (errorText) message = errorText.slice(0, 200);
    }
    return NextResponse.json(
      { error: message, details: errorText ?? undefined },
      { status: 502 },
    );
  }

  const clientSecretJson = (await clientSecretResponse.json()) as {
    value?: string;
    expires_at?: number;
    session?: { id?: string };
  };

  if (!clientSecretJson.value) {
    return NextResponse.json(
      { error: "OpenAI did not return a client secret" },
      { status: 502 },
    );
  }

  return NextResponse.json({
    model,
    sessionId: clientSecretJson.session?.id,
    clientSecret: clientSecretJson.value,
    clientSecretExpiresAt: clientSecretJson.expires_at ?? 0,
    candidate: {
      id: profileRow.candidate_id,
      name: candidateName,
    },
    job: {
      title: jobTitle,
    },
  });
}

