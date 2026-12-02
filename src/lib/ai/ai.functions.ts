import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type {
  AICareerChatMessage,
  AIRecommendation,
  CandidateRanking,
  ParsedResume,
} from "@/types";

const jsonRecordSchema = z.record(z.unknown());

export const parseResumeFn = createServerFn({ method: "POST" })
  .validator(z.object({ resumeText: z.string() }))
  .handler(async ({ data }): Promise<ParsedResume> => {
    const { geminiAdapter } = await import("./gemini-adapter");
    return geminiAdapter.parseResume(data.resumeText);
  });

export const getRecommendationsFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      profile: jsonRecordSchema,
      jobs: z.array(jsonRecordSchema),
    }),
  )
  .handler(async ({ data }): Promise<AIRecommendation[]> => {
    const { geminiAdapter } = await import("./gemini-adapter");
    return geminiAdapter.generateJobRecommendations(data.profile, data.jobs);
  });

export const rankCandidatesFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      job: jsonRecordSchema,
      candidates: z.array(jsonRecordSchema),
    }),
  )
  .handler(async ({ data }): Promise<CandidateRanking[]> => {
    const { geminiAdapter } = await import("./gemini-adapter");
    return geminiAdapter.rankCandidates(data.job, data.candidates);
  });

export const careerChatFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      history: z.array(
        z.object({
          id: z.string(),
          user_id: z.string(),
          session_id: z.string(),
          role: z.enum(["user", "assistant"]),
          content: z.string(),
          language: z.enum(["en", "sw"]),
          created_at: z.string(),
        }),
      ),
      userMessage: z.string(),
      language: z.enum(["en", "sw"]),
    }),
  )
  .handler(async ({ data }): Promise<string> => {
    const { geminiAdapter } = await import("./gemini-adapter");
    return geminiAdapter.careerAssistantChat(
      data.history as AICareerChatMessage[],
      data.userMessage,
      data.language,
    );
  });

export const detectFraudFn = createServerFn({ method: "POST" })
  .validator(z.object({ jobData: jsonRecordSchema }))
  .handler(async ({ data }): Promise<{ riskScore: number; isFraud: boolean; reason: string }> => {
    const { geminiAdapter } = await import("./gemini-adapter");
    return geminiAdapter.detectJobFraud(data.jobData);
  });

export const detectDuplicateJobFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      newJob: jsonRecordSchema,
      existingJobs: z.array(jsonRecordSchema),
    }),
  )
  .handler(
    async ({ data }): Promise<{ isDuplicate: boolean; score: number; existingJobId?: string }> => {
      const { geminiAdapter } = await import("./gemini-adapter");
      return geminiAdapter.detectDuplicateJob(data.newJob, data.existingJobs);
    },
  );
