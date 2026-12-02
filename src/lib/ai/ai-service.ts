import {
  careerChatFn,
  detectDuplicateJobFn,
  detectFraudFn,
  getRecommendationsFn,
  parseResumeFn,
  rankCandidatesFn,
} from "./ai.functions";
import type {
  AIProviderAdapter,
  ParsedResume,
  AIRecommendation,
  CandidateRanking,
  AICareerChatMessage,
} from "@/types";

const toRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" ? (value as Record<string, unknown>) : {};

const serverGeminiAdapter: AIProviderAdapter = {
  name: "Google Gemini AI Server Adapter",
  parseResume: (text: string) => parseResumeFn({ data: { resumeText: text } }),
  generateJobRecommendations: (profile: unknown, jobs: unknown[]) =>
    getRecommendationsFn({ data: { profile: toRecord(profile), jobs: jobs.map(toRecord) } }),
  rankCandidates: (job: unknown, candidates: unknown[]) =>
    rankCandidatesFn({ data: { job: toRecord(job), candidates: candidates.map(toRecord) } }),
  careerAssistantChat: (
    history: AICareerChatMessage[],
    userMessage: string,
    language: "en" | "sw",
  ) => careerChatFn({ data: { history, userMessage, language } }),
  detectJobFraud: (jobData: unknown) => detectFraudFn({ data: { jobData: toRecord(jobData) } }),
  detectDuplicateJob: (newJob: unknown, existingJobs: unknown[]) =>
    detectDuplicateJobFn({
      data: { newJob: toRecord(newJob), existingJobs: existingJobs.map(toRecord) },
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

  async rankCandidates(job: object, candidates: object[]): Promise<CandidateRanking[]> {
    return this.adapter.rankCandidates(job, candidates);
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
