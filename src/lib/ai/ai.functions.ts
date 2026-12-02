import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type {
  AICareerChatMessage,
  AIRecommendation,
  CandidateRanking,
  ParsedResume,
} from "@/types";

// These limits cap model cost and payload size before any Gemini request runs.
// Keep the records deliberately small: callers should send only fields needed by each task.
const boundedRecord = z
  .record(z.unknown())
  .refine((value) => JSON.stringify(value).length <= 12_000, "Input record is too large");

const boundedRecords = z.array(boundedRecord).max(20, "A maximum of 20 records is allowed");

// Process-local burst guard. This is defense in depth, not a distributed rate limiter:
// serverless instances can scale independently and reset this map on cold starts.
// Add an edge/WAF or shared-store rate limit before production traffic.
const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_FUNCTION_PER_WINDOW = 30;
const requestWindows = new Map<string, { startedAt: number; count: number }>();

function enforceRequestLimit(functionName: string): void {
  const now = Date.now();
  const current = requestWindows.get(functionName);

  if (!current || now - current.startedAt >= WINDOW_MS) {
    requestWindows.set(functionName, { startedAt: now, count: 1 });
    return;
  }

  if (current.count >= MAX_REQUESTS_PER_FUNCTION_PER_WINDOW) {
    throw new Error("Too many AI requests. Please wait one minute and try again.");
  }

  current.count += 1;
}

async function runGuarded<T>(functionName: string, operation: () => Promise<T>): Promise<T> {
  enforceRequestLimit(functionName);
  return operation();
}

export const parseResumeFn = createServerFn({ method: "POST" })
  .validator(z.object({ resumeText: z.string().trim().min(1).max(12_000) }))
  .handler(async ({ data }): Promise<ParsedResume> =>
    runGuarded("parseResume", async () => {
      const { geminiAdapter } = await import("./gemini-adapter");
      return geminiAdapter.parseResume(data.resumeText);
    }),
  );

export const getRecommendationsFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      profile: boundedRecord,
      jobs: boundedRecords,
    }),
  )
  .handler(async ({ data }): Promise<AIRecommendation[]> =>
    runGuarded("getRecommendations", async () => {
      const { geminiAdapter } = await import("./gemini-adapter");
      return geminiAdapter.generateJobRecommendations(data.profile, data.jobs);
    }),
  );

export const rankCandidatesFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      job: boundedRecord,
      candidates: boundedRecords,
    }),
  )
  .handler(async ({ data }): Promise<CandidateRanking[]> =>
    runGuarded("rankCandidates", async () => {
      const { geminiAdapter } = await import("./gemini-adapter");
      return geminiAdapter.rankCandidates(data.job, data.candidates);
    }),
  );

export const careerChatFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      history: z
        .array(
          z.object({
            id: z.string().max(128),
            user_id: z.string().max(128),
            session_id: z.string().max(128),
            role: z.enum(["user", "assistant"]),
            content: z.string().max(3_000),
            language: z.enum(["en", "sw"]),
            created_at: z.string().max(64),
          }),
        )
        .max(10),
      userMessage: z.string().trim().min(1).max(4_000),
      language: z.enum(["en", "sw"]),
    }),
  )
  .handler(async ({ data }): Promise<string> =>
    runGuarded("careerChat", async () => {
      const { geminiAdapter } = await import("./gemini-adapter");
      return geminiAdapter.careerAssistantChat(
        data.history as AICareerChatMessage[],
        data.userMessage,
        data.language,
      );
    }),
  );

export const detectFraudFn = createServerFn({ method: "POST" })
  .validator(z.object({ jobData: boundedRecord }))
  .handler(async ({ data }): Promise<{ riskScore: number; isFraud: boolean; reason: string }> =>
    runGuarded("detectFraud", async () => {
      const { geminiAdapter } = await import("./gemini-adapter");
      return geminiAdapter.detectJobFraud(data.jobData);
    }),
  );

export const detectDuplicateJobFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      newJob: boundedRecord,
      existingJobs: boundedRecords,
    }),
  )
  .handler(
    async ({ data }): Promise<{ isDuplicate: boolean; score: number; existingJobId?: string }> =>
      runGuarded("detectDuplicateJob", async () => {
        const { geminiAdapter } = await import("./gemini-adapter");
        return geminiAdapter.detectDuplicateJob(data.newJob, data.existingJobs);
      }),
  );
