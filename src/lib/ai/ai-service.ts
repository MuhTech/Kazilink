import {
  careerChatFn,
  detectDuplicateJobFn,
  detectFraudFn,
  getRecommendationsFn,
  parseResumeFn,
  rankCandidatesFn,
} from "./ai.functions";
import { supabase } from "@/integrations/supabase/client";
import type {
  AIProviderAdapter,
  ParsedResume,
  AIRecommendation,
  CandidateRanking,
  AICareerChatMessage,
} from "@/types";

const toRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" ? (value as Record<string, unknown>) : {};

async function getAccessToken(): Promise<string> {
  const { data, error } = await supabase.auth.getSession();
  const accessToken = data.session?.access_token;
  if (error || !accessToken) {
    throw new Error("Please sign in to use KaziLink AI.");
  }
  return accessToken;
}

async function getOptionalAccessToken(): Promise<string | undefined> {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw new Error("Unable to read your sign-in session.");
  return data.session?.access_token;
}

const serverGeminiAdapter: AIProviderAdapter = {
  name: "Google Gemini AI Server Adapter",
  parseResume: async (text: string) =>
    parseResumeFn({ data: { accessToken: await getAccessToken(), resumeText: text } }),
  generateJobRecommendations: async (profile: unknown, jobs: unknown[]) =>
    getRecommendationsFn({
      data: {
        accessToken: await getAccessToken(),
        profile: toRecord(profile),
        jobs: jobs.map(toRecord),
      },
    }),
  rankCandidates: async (jobId: string) =>
    rankCandidatesFn({ data: { accessToken: await getAccessToken(), jobId } }),
  careerAssistantChat: async (
    history: AICareerChatMessage[],
    userMessage: string,
    language: "en" | "sw",
  ) =>
    careerChatFn({
      data: { accessToken: await getOptionalAccessToken(), history, userMessage, language },
    }),
  detectJobFraud: async (jobData: unknown) =>
    detectFraudFn({ data: { accessToken: await getAccessToken(), jobData: toRecord(jobData) } }),
  detectDuplicateJob: async (newJob: unknown, existingJobs: unknown[]) =>
    detectDuplicateJobFn({
      data: {
        accessToken: await getAccessToken(),
        newJob: toRecord(newJob),
        existingJobs: existingJobs.map(toRecord),
      },
    }),
};

export class AIService {
  private adapter: AIProviderAdapter = serverGeminiAdapter;

  setAdapter(newAdapter: AIProviderAdapter) {
    this.adapter = newAdapter;
  }

  getAdapterName(): string {
    return this.adapter.name;
  }

  async parseResume(resumeText: string): Promise<ParsedResume> {
    return this.adapter.parseResume(resumeText);
  }

  async getRecommendations(profile: object, jobs: object[]): Promise<AIRecommendation[]> {
    return this.adapter.generateJobRecommendations(profile, jobs);
  }

  async rankCandidates(jobId: string): Promise<CandidateRanking[]> {
    return this.adapter.rankCandidates(jobId);
  }

  async careerChat(
    history: AICareerChatMessage[],
    userMessage: string,
    language: "en" | "sw",
  ): Promise<string> {
    return this.adapter.careerAssistantChat(history, userMessage, language);
  }

  async detectFraud(
    jobData: object,
  ): Promise<{ riskScore: number; isFraud: boolean; reason: string }> {
    return this.adapter.detectJobFraud(jobData);
  }

  async detectDuplicateJob(
    newJob: object,
    existingJobs: object[],
  ): Promise<{ isDuplicate: boolean; score: number; existingJobId?: string }> {
    return this.adapter.detectDuplicateJob(newJob, existingJobs);
  }
}

export const aiService = new AIService();
