import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type {
  AICareerChatMessage,
  AIRecommendation,
  CandidateRanking,
  ParsedResume,
} from "@/types";

// These limits cap model cost and payload size before any Gemini request runs.
const boundedRecord = z
  .record(z.string(), z.unknown())
  .refine((value) => JSON.stringify(value).length <= 12_000, "Input record is too large");
const boundedRecords = z.array(boundedRecord).max(20, "A maximum of 20 records is allowed");
const accessTokenSchema = z.string().min(1).max(4096);

// Process-local per-user burst guard. This is defense in depth, not a distributed
// rate limiter. Configure an edge/WAF or shared-store limiter before public launch.
const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_USER_PER_FUNCTION = 20;
const requestWindows = new Map<string, { startedAt: number; count: number }>();

function enforceRequestLimit(functionName: string, userId: string): void {
  const now = Date.now();
  const key = `${functionName}:${userId}`;
  const current = requestWindows.get(key);

  if (requestWindows.size > 5_000) {
    for (const [storedKey, entry] of requestWindows) {
      if (now - entry.startedAt >= WINDOW_MS) requestWindows.delete(storedKey);
    }
  }

  if (!current || now - current.startedAt >= WINDOW_MS) {
    requestWindows.set(key, { startedAt: now, count: 1 });
    return;
  }

  if (current.count >= MAX_REQUESTS_PER_USER_PER_FUNCTION) {
    throw new Error("Too many AI requests. Please wait one minute and try again.");
  }

  current.count += 1;
}

async function runGuarded<T>(
  functionName: string,
  userId: string,
  operation: () => Promise<T>,
): Promise<T> {
  enforceRequestLimit(functionName, userId);
  return operation();
}

export const parseResumeFn = createServerFn({ method: "POST" })
  .validator(
    z.object({ accessToken: accessTokenSchema, resumeText: z.string().trim().min(1).max(12_000) }),
  )
  .handler(async ({ data }): Promise<ParsedResume> => {
    const { requireAuthenticatedAiUser } = await import("./ai-auth.server");
    const context = await requireAuthenticatedAiUser(data.accessToken);
    return runGuarded("parseResume", context.userId, async () => {
      const { geminiAdapter } = await import("./gemini-adapter");
      return geminiAdapter.parseResume(data.resumeText);
    });
  });

export const getRecommendationsFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      accessToken: accessTokenSchema,
      profile: boundedRecord,
      jobs: boundedRecords,
    }),
  )
  .handler(async ({ data }): Promise<AIRecommendation[]> => {
    const { requireAuthenticatedAiUser } = await import("./ai-auth.server");
    const context = await requireAuthenticatedAiUser(data.accessToken);
    return runGuarded("getRecommendations", context.userId, async () => {
      const { geminiAdapter } = await import("./gemini-adapter");
      return geminiAdapter.generateJobRecommendations(data.profile, data.jobs);
    });
  });

export const rankCandidatesFn = createServerFn({ method: "POST" })
  .validator(z.object({ accessToken: accessTokenSchema, jobId: z.string().uuid() }))
  .handler(async ({ data }): Promise<CandidateRanking[]> => {
    const {
      getAuthorizedJobApplicants,
      requireAuthenticatedAiUser,
    } = await import("./ai-auth.server");
    const context = await requireAuthenticatedAiUser(data.accessToken);
    return runGuarded("rankCandidates", context.userId, async () => {
      const { job, candidates } = await getAuthorizedJobApplicants(context, data.jobId);
      const { geminiAdapter } = await import("./gemini-adapter");
      return geminiAdapter.rankCandidates(job, candidates);
    });
  });

export const careerChatFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      accessToken: accessTokenSchema.optional(),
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
  .handler(async ({ data }): Promise<string> => {
    const context = data.accessToken
      ? await (await import("./ai-auth.server")).requireAuthenticatedAiUser(data.accessToken)
      : null;
    const expectedUserId = context?.userId ?? "guest";
    if (
      data.history.some(
        (message) =>
          message.user_id !== expectedUserId &&
          !(context && message.user_id === "guest" && message.role === "assistant"),
      )
    ) {
      throw new Error("Chat history does not belong to the signed-in account.");
    }

    return runGuarded("careerChat", expectedUserId, async () => {
      const { geminiAdapter } = await import("./gemini-adapter");
      return geminiAdapter.careerAssistantChat(
        data.history as AICareerChatMessage[],
        data.userMessage,
        data.language,
      );
    });
  });

export const detectFraudFn = createServerFn({ method: "POST" })
  .validator(z.object({ accessToken: accessTokenSchema, jobData: boundedRecord }))
  .handler(async ({ data }): Promise<{ riskScore: number; isFraud: boolean; reason: string }> => {
    const { requireAuthenticatedAiUser } = await import("./ai-auth.server");
    const context = await requireAuthenticatedAiUser(data.accessToken);
    return runGuarded("detectFraud", context.userId, async () => {
      const { geminiAdapter } = await import("./gemini-adapter");
      return geminiAdapter.detectJobFraud(data.jobData);
    });
  });

export const detectDuplicateJobFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      accessToken: accessTokenSchema,
      newJob: boundedRecord,
      existingJobs: boundedRecords,
    }),
  )
  .handler(
    async ({ data }): Promise<{ isDuplicate: boolean; score: number; existingJobId?: string }> => {
      const { requireAuthenticatedAiUser } = await import("./ai-auth.server");
      const context = await requireAuthenticatedAiUser(data.accessToken);
      return runGuarded("detectDuplicateJob", context.userId, async () => {
        const { geminiAdapter } = await import("./gemini-adapter");
        return geminiAdapter.detectDuplicateJob(data.newJob, data.existingJobs);
      });
    },
  );
