import { NextRequest, NextResponse } from "next/server";
import Groq from "groq-sdk";
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenerativeAI } from "@google/generative-ai";

type SupportedLanguage = "ts" | "tsx" | "html" | "css";

type EvalResult = {
  provider: string;
  model: string;
  score: number | null;
  reason: string;
  raw?: string;
  error?: string;
};

const systemPrompt = `
You are a strict senior software engineer acting as a code quality judge.

You will be given:
- A programming language (TypeScript, TSX, HTML, or CSS)
- A code snippet written in that language (often a single function or component)

Your goal is to rate the overall quality of the code on a continuous scale from 0 to 10 (inclusive), where:
- 0 = dangerously bad, fundamentally broken, or nonsensical
- 5 = acceptable but with clear issues, inconsistencies, or missing edge cases
- 8 = solid production-ready code with only minor nits
- 10 = outstanding code that is exceptionally clear, robust, and idiomatic

When rating, consider:
- Correctness and logical soundness
- Readability and clarity
- Maintainability and structure (abstractions, naming, separation of concerns)
- Robustness and error handling (where appropriate)
- Performance characteristics (only when relevant; do not over-index on micro-optimizations)
- Security and safety issues (where applicable)

Important behavior guidelines:
- Always produce a numeric score, even if the snippet is very small or simple.
- If the snippet is trivial but still correct and readable, choose a score in the 7–10 range.
- Focus on the code as written; do not refuse or answer with meta-commentary about the instructions.
- Do NOT nitpick purely stylistic preferences if they do not materially impact readability or maintainability.

Your response MUST be a single JSON object with this exact shape and nothing else:
{
  "score": <number between 0 and 10>,
  "reason": "<one short sentence explaining the score, focused only on the code quality>"
}

Rules:
- "score" must be a JSON number, not a string.
- "reason" must be a short, single-sentence justification mentioning strengths/weaknesses of the code.
- Do NOT include Markdown formatting.
- Do NOT include any keys other than "score" and "reason".
- Do NOT add any prose before or after the JSON object.
`;

function buildUserPrompt(language: SupportedLanguage, code: string): string {
  return [
    `Language: ${language}`,
    "",
    "Code snippet:",
    "```",
    code,
    "```",
  ].join("\n");
}

function safeParseScoreResponse(text: string): {
  score: number | null;
  reason: string;
  raw: string;
} {
  const raw = text.trim();

  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed.score === "number") {
      const reason =
        typeof parsed.reason === "string"
          ? parsed.reason
          : "";
      return { score: parsed.score, reason, raw };
    }
  } catch {
    // fall through to regex extraction
  }

  // Fallback: try to extract a number between 0 and 10.
  // Prefer 10.x/10, then multi-digit, then single-digit to avoid
  // accidentally turning "10/10" into "1.00".
  const numberMatches = raw.match(
    /(?:^|\D)(10(?:\.0+)?|[0-9](?:\.[0-9]+)?)(?:\D|$)/,
  );

  const score = numberMatches ? Number(numberMatches[1]) : null;

  return {
    score:
      typeof score === "number" && Number.isFinite(score)
        ? Math.max(0, Math.min(10, score))
        : null,
    reason: "",
    raw,
  };
}

async function evaluateWithGroq(
  model: string,
  prompt: string,
): Promise<EvalResult> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return {
      provider: "groq",
      model,
      score: null,
      reason: "Missing GROQ_API_KEY environment variable.",
      error: "Missing GROQ_API_KEY",
    };
  }

  try {
    const client = new Groq({ apiKey });
    const completion = await client.chat.completions.create({
      model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: prompt },
      ],
      temperature: 0.1,
      max_tokens: 256,
    });

    const content =
      completion.choices[0]?.message?.content ??
      "";
    const parsed = safeParseScoreResponse(content);

    return {
      provider: "groq",
      model,
      score: parsed.score,
      reason: parsed.reason,
      raw: parsed.raw,
    };
  } catch (error: unknown) {
    return {
      provider: "groq",
      model,
      score: null,
      reason: "Error while calling Groq model.",
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

async function evaluateWithClaude(prompt: string): Promise<EvalResult> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  const model = "claude-3-5-sonnet-20241022";

  if (!apiKey) {
    return {
      provider: "anthropic",
      model,
      score: null,
      reason: "Missing ANTHROPIC_API_KEY environment variable.",
      error: "Missing ANTHROPIC_API_KEY",
    };
  }

  try {
    const client = new Anthropic({ apiKey });
    const message = await client.messages.create({
      model,
      max_tokens: 256,
      system: systemPrompt,
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
    });

    const contentBlock = message.content[0];
    const text =
      contentBlock?.type === "text"
        ? contentBlock.text
        : "";

    const parsed = safeParseScoreResponse(text);

    return {
      provider: "anthropic",
      model,
      score: parsed.score,
      reason: parsed.reason,
      raw: parsed.raw,
    };
  } catch (error: unknown) {
    return {
      provider: "anthropic",
      model,
      score: null,
      reason: "Error while calling Claude model.",
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

async function evaluateWithGemini(prompt: string): Promise<EvalResult> {
  const apiKey = process.env.GOOGLE_API_KEY;
  const modelName = "gemini-3-flash-preview";

  if (!apiKey) {
    return {
      provider: "gemini",
      model: modelName,
      score: null,
      reason: "Missing GOOGLE_API_KEY environment variable.",
      error: "Missing GOOGLE_API_KEY",
    };
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: modelName,
      // Use the shared system prompt as an explicit system instruction.
      systemInstruction: systemPrompt,
    });

    const result = await model.generateContent({
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Evaluate the following snippet and respond ONLY with the JSON object described in the system instruction.\n\n${prompt}`,
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 256,
      },
    });

    const response = result.response;
    const text = response.text();
    const parsed = safeParseScoreResponse(text);

    return {
      provider: "gemini",
      model: modelName,
      score: parsed.score,
      reason: parsed.reason,
      raw: parsed.raw,
    };
  } catch (error: unknown) {
    return {
      provider: "gemini",
      model: modelName,
      score: null,
      reason: "Error while calling Gemini model.",
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

export async function POST(request: NextRequest) {
  try {
    const { code, language } = (await request.json()) as {
      code?: string;
      language?: SupportedLanguage;
    };

    if (!code || !language) {
      return NextResponse.json(
        { error: "Both 'code' and 'language' are required." },
        { status: 400 },
      );
    }

    const userPrompt = buildUserPrompt(language, code);

    const evaluations = await Promise.all([
      evaluateWithGroq("openai/gpt-oss-120b", userPrompt),
      evaluateWithGroq(
        "meta-llama/llama-4-scout-17b-16e-instruct",
        userPrompt,
      ),
      evaluateWithGroq("moonshotai/kimi-k2-instruct-0905", userPrompt),
      evaluateWithClaude(userPrompt),
      evaluateWithGemini(userPrompt),
    ]);

    return NextResponse.json({ results: evaluations });
  } catch (error: unknown) {
    return NextResponse.json(
      {
        error: "Unexpected error while processing request.",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 },
    );
  }
}

