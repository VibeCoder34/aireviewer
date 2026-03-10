import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

type SessionRequestBody = {
  interviewId?: string;
  candidateId?: string;
};

export async function POST(request: NextRequest) {
  const openaiApiKey = process.env.OPENAI_API_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!openaiApiKey) {
    return NextResponse.json({ error: "OPENAI_API_KEY is not configured" }, { status: 500 });
  }

  if (!supabaseUrl || !supabaseServiceKey) {
    return NextResponse.json(
      { error: "Supabase server configuration is missing" },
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

  const supabase = createClient(supabaseUrl, supabaseServiceKey, {
    auth: { persistSession: false },
  });

  type Row = {
    candidate_id: string;
    candidate_full_name: string | null;
    resume_text: string | null;
    job_title: string | null;
    ai_instructions: string | null;
  };

  let profileRow: Row | null = null;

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
            ai_instructions
          )
        )
      `,
      )
      .eq("id", interviewId)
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
      ai_instructions: job?.ai_instructions ?? null,
    };
  } else if (candidateId) {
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
          ai_instructions
        )
      `,
      )
      .eq("id", candidateId)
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
      ai_instructions: job?.ai_instructions ?? null,
    };
  }

  if (!profileRow) {
    return NextResponse.json({ error: "Unable to resolve interview context" }, { status: 500 });
  }

  const candidateName = profileRow.candidate_full_name ?? "the candidate";
  const jobTitle = profileRow.job_title ?? "the role";
  const instructionsFromJob = profileRow.ai_instructions ?? "";
  const resumeText = profileRow.resume_text ?? "";

  const synthesizedSystemPrompt = [
    "Sen deneyimli bir İK (İnsan Kaynakları) uzmanısın. Profesyonel ama samimi bir mülakat yürüt.",
    `Adayın adı: "${candidateName}".`,
    `Pozisyon: "${jobTitle}".`,
    instructionsFromJob
      ? `İlan sahibinin AI talimatları:\n${instructionsFromJob}`
      : "",
    resumeText
      ? `Adayın özgeçmiş metni (buna göre somut takip soruları sor):\n${resumeText}`
      : "",
    "Adayı adıyla selamla, pozisyonu belirt ve kısa bir açılış sorusuyla rahatlamasını sağla. Tonun hem profesyonel hem dostça olsun.",
    "Mülakat doğal bir şekilde sona erdiğinde, tüm sorular cevaplandığında veya aday vedalaşmaya geçtiğinde mutlaka end_interview aracını (tool) çağırarak oturumu kapat.",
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
              create_response: true,
              silence_duration_ms: 500,
            },
            transcription: {
              model: "whisper-1",
              language: "tr",
            },
          },
        },
        tools: [
          {
            type: "function",
            name: "end_interview",
            description:
              "Mülakat doğal olarak bittiğinde veya tüm sorular cevaplandığında çağrılır. Oturumu sonlandırır.",
            parameters: {
              type: "object",
              properties: {
                summary: {
                  type: "string",
                  description: "Kısa mülakat özeti (isteğe bağlı).",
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
    let message = "OpenAI oturum açılamadı.";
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

