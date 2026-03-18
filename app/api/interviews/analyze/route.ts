import { NextRequest, NextResponse } from "next/server";
import {
  validateRecruiterAccess,
  getServiceRoleClient,
} from "@/lib/security";
import { INTERVIEW_VERDICT } from "@/lib/constants";

type TranscriptEntry = {
  role: "assistant" | "candidate";
  text: string;
  timestamp: string;
};

type SkillScore = {
  skill: string;
  score: number;
  rationale: string;
};

type TranscriptAnalysisItem = {
  questionIndex: number;
  deepDive: string;
};

type AnalysisResult = {
  overallScore: number;
  verdict: (typeof INTERVIEW_VERDICT)[keyof typeof INTERVIEW_VERDICT];
  summary: string;
  skillScores: SkillScore[];
  sentimentMetrics: {
    confidence: number;
    engagement: number;
    clarity: number;
  };
  strengths: string[];
  improvements: string[];
  transcriptAnalysis: TranscriptAnalysisItem[];
};

export async function POST(request: NextRequest) {
  const openaiApiKey = process.env.OPENAI_API_KEY;

  if (!openaiApiKey) {
    return NextResponse.json(
      { error: "Server configuration error" },
      { status: 500 },
    );
  }

  const body = (await request.json().catch(() => ({}))) as { interviewId?: string };
  const interviewId = body.interviewId?.trim();

  if (!interviewId) {
    return NextResponse.json(
      { error: "interviewId is required" },
      { status: 400 },
    );
  }

  // Only recruiters can trigger analysis
  const authResult = await validateRecruiterAccess(interviewId);

  if (!authResult.valid) {
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status },
    );
  }

  const supabase = getServiceRoleClient();

  const { data: interviewData, error: interviewError } = await supabase
    .from("interviews")
    .select(
      `
      id,
      transcript,
      analysis,
      candidate_id,
      candidates!inner (
        full_name,
        email,
        resume_text,
        job_id,
        jobs!inner (
          title,
          description,
          ai_instructions,
          skills
        )
      )
    `,
    )
    .eq("id", interviewId)
    .is("deleted_at", null)
    .maybeSingle();

  if (interviewError) {
    return NextResponse.json({ error: interviewError.message }, { status: 500 });
  }

  if (!interviewData) {
    return NextResponse.json({ error: "Interview not found" }, { status: 404 });
  }

  const candidate = (interviewData as any).candidates;
  const job = candidate?.jobs;
  const transcript = interviewData.transcript as TranscriptEntry[] | null;

  if (!transcript || transcript.length === 0) {
    return NextResponse.json(
      { error: "No transcript available for analysis" },
      { status: 400 },
    );
  }

  const candidateName = candidate?.full_name ?? "Unknown Candidate";
  const candidateEmail = candidate?.email ?? "";
  const resumeText = candidate?.resume_text ?? "";
  const jobTitle = job?.title ?? "Unknown Position";
  const jobDescription = job?.description ?? "";
  const aiInstructions = job?.ai_instructions ?? "";
  const requiredSkills: string[] = job?.skills ?? [];

  const formattedTranscript = transcript
    .map((entry, idx) => {
      const speaker = entry.role === "assistant" ? "AI Interviewer" : "Candidate";
      return `[${idx}] ${speaker}: ${entry.text}`;
    })
    .join("\n\n");

  const analysisPrompt = `You are an expert HR analyst and interview evaluator. Analyze the following interview transcript and provide a comprehensive, structured evaluation in English.

## CONTEXT

**Position:** ${jobTitle}
**Job Description:** ${jobDescription}
**Required Skills:** ${requiredSkills.join(", ") || "Not specified"}
**AI Interview Instructions:** ${aiInstructions || "Standard interview"}

**Candidate:** ${candidateName}
**Candidate Resume Summary:**
${resumeText || "No resume provided"}

## INTERVIEW TRANSCRIPT

${formattedTranscript}

## CRITICAL EVALUATION RULES

**HALLUCINATION PROTECTION - MANDATORY:**
Base your evaluation ONLY on the provided transcript. Do NOT assume skills, experiences, or knowledge that were not explicitly mentioned or demonstrated during the interview. If the candidate did not discuss a required skill, score it as "Not Assessed" or low. Do NOT infer capabilities from the resume alone—only count what was actually demonstrated in the interview.

**CONTEXTUAL ACCURACY:**
Compare the candidate's responses directly against:
1. The job description requirements
2. The AI interview instructions provided by the hiring manager
3. The required skills list

The final verdict MUST reflect how well the candidate matches these specific requirements, not general interview performance.

## YOUR TASK

Analyze this interview and return a JSON object with the following exact structure. All text output must be in English.

{
  "overallScore": <number 0-100>,
  "verdict": "<one of: 'Highly Recommended', 'Recommended', 'Maybe', 'Not Recommended'>",
  "summary": "<2-3 sentence executive summary of the candidate's performance>",
  "skillScores": [
    {
      "skill": "<skill name from required skills or identified from interview>",
      "score": <number 0-100>,
      "rationale": "<brief explanation for this score based ONLY on transcript evidence>"
    }
  ],
  "sentimentMetrics": {
    "confidence": <number 0-100, how confident did the candidate appear>,
    "engagement": <number 0-100, how engaged and interested was the candidate>,
    "clarity": <number 0-100, how clearly did the candidate communicate>
  },
  "strengths": [
    "<strength 1 - specific and evidence-based from transcript>",
    "<strength 2>",
    "<strength 3>"
  ],
  "improvements": [
    "<area for improvement 1 - constructive and specific>",
    "<area for improvement 2>",
    "<area for improvement 3>"
  ],
  "transcriptAnalysis": [
    {
      "questionIndex": <index of a candidate response worth analyzing>,
      "deepDive": "<detailed analysis of this specific answer - what was good, what could be better, technical accuracy, etc.>"
    }
  ]
}

## CALIBRATED SCORING RUBRIC

**90-100: Exceptional**
- Deep technical mastery with no significant gaps
- Exceeded expectations on all key requirements
- Provided concrete, measurable examples with clear impact
- Demonstrated strategic thinking and leadership potential
- Communication was exemplary

**70-89: Strong Candidate**
- Solid technical knowledge with minor areas for growth
- Met most job requirements convincingly
- Provided good examples, though some lacked depth
- Showed clear potential for the role
- Communication was effective

**50-69: Basic Knowledge**
- Surface-level understanding of key concepts
- Lacks depth in specific requirements from the job description
- Examples were vague or not directly relevant
- Requires significant development in some areas
- Communication had notable gaps

**Below 50: Not Suitable for the Role**
- Significant gaps in required technical knowledge
- Failed to demonstrate key competencies
- Responses were unclear, vague, or concerning
- Does not meet minimum requirements for the position

## VERDICT MAPPING (align with score)

- 90-100 → "Highly Recommended"
- 70-89 → "Recommended"  
- 50-69 → "Maybe"
- Below 50 → "Not Recommended"

Return ONLY the JSON object, no additional text or markdown formatting.`;

  try {
    const openaiResponse = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${openaiApiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: "You are an expert HR analyst providing interview evaluations in English. Return only valid JSON without markdown code blocks. All text content in the JSON must be in English.",
          },
          {
            role: "user",
            content: analysisPrompt,
          },
        ],
        temperature: 0.3,
        max_tokens: 4000,
      }),
    });

    if (!openaiResponse.ok) {
      const errorText = await openaiResponse.text().catch(() => "Unknown error");
      console.error("[Analyze] OpenAI error:", errorText);
      return NextResponse.json(
        { error: "Failed to analyze interview with AI" },
        { status: 502 },
      );
    }

    const openaiData = (await openaiResponse.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };

    const rawContent = openaiData.choices?.[0]?.message?.content ?? "";
    
    let cleanedContent = rawContent.trim();
    if (cleanedContent.startsWith("```json")) {
      cleanedContent = cleanedContent.slice(7);
    } else if (cleanedContent.startsWith("```")) {
      cleanedContent = cleanedContent.slice(3);
    }
    if (cleanedContent.endsWith("```")) {
      cleanedContent = cleanedContent.slice(0, -3);
    }
    cleanedContent = cleanedContent.trim();

    let analysis: AnalysisResult;
    try {
      analysis = JSON.parse(cleanedContent) as AnalysisResult;
    } catch (parseError) {
      console.error("[Analyze] Failed to parse AI response:", cleanedContent);
      return NextResponse.json(
        { error: "AI returned invalid JSON response" },
        { status: 500 },
      );
    }

    analysis.overallScore = Math.max(0, Math.min(100, Math.round(analysis.overallScore)));
    analysis.sentimentMetrics.confidence = Math.max(0, Math.min(100, Math.round(analysis.sentimentMetrics.confidence)));
    analysis.sentimentMetrics.engagement = Math.max(0, Math.min(100, Math.round(analysis.sentimentMetrics.engagement)));
    analysis.sentimentMetrics.clarity = Math.max(0, Math.min(100, Math.round(analysis.sentimentMetrics.clarity)));

    for (const skill of analysis.skillScores) {
      skill.score = Math.max(0, Math.min(100, Math.round(skill.score)));
    }

    const validVerdicts = Object.values(INTERVIEW_VERDICT);
    if (!validVerdicts.includes(analysis.verdict)) {
      if (analysis.overallScore >= 85) analysis.verdict = INTERVIEW_VERDICT.HIGHLY_RECOMMENDED;
      else if (analysis.overallScore >= 70) analysis.verdict = INTERVIEW_VERDICT.RECOMMENDED;
      else if (analysis.overallScore >= 55) analysis.verdict = INTERVIEW_VERDICT.MAYBE;
      else analysis.verdict = INTERVIEW_VERDICT.NOT_RECOMMENDED;
    }

    const { error: updateError } = await supabase
      .from("interviews")
      .update({
        analysis,
        analyzed_at: new Date().toISOString(),
        status: "COMPLETED",
      })
      .eq("id", interviewId)
      .is("deleted_at", null);

    if (updateError) {
      console.error("[Analyze] Failed to save analysis:", updateError);
      return NextResponse.json(
        { error: "Failed to save analysis to database" },
        { status: 500 },
      );
    }

    const candidateId = (interviewData as { candidate_id?: string })?.candidate_id;
    if (candidateId) {
      await supabase
        .from("candidates")
        .update({
          latest_verdict: analysis.verdict,
          latest_overall_score: analysis.overallScore,
        })
        .eq("id", candidateId)
        .is("deleted_at", null);
    }

    return NextResponse.json({
      success: true,
      analysis,
      candidate: {
        name: candidateName,
        email: candidateEmail,
      },
      job: {
        title: jobTitle,
      },
    });
  } catch (err) {
    console.error("[Analyze] Unexpected error:", err);
    return NextResponse.json(
      { error: "An unexpected error occurred during analysis" },
      { status: 500 },
    );
  }
}
