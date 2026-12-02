import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

type AuthenticatedAiContext = {
  userId: string;
  supabase: SupabaseClient<Database>;
};

function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key =
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    throw new Error("Supabase server configuration is incomplete.");
  }

  return { url, key };
}

/**
 * A browser-supplied access token is only an identity claim until Supabase
 * Auth verifies it with getUser(). Never trust a user ID or role from input.
 */
export async function requireAuthenticatedAiUser(
  accessToken: string,
): Promise<AuthenticatedAiContext> {
  if (!accessToken || accessToken.length > 4096) {
    throw new Error("Please sign in to use KaziLink AI.");
  }

  const { url, key } = getSupabaseConfig();
  const supabase = createClient<Database>(url, key, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  const { data, error } = await supabase.auth.getUser(accessToken);
  if (error || !data.user) {
    throw new Error("Your session is invalid or expired. Please sign in again.");
  }

  return { userId: data.user.id, supabase };
}

export async function requireAiRole(
  context: AuthenticatedAiContext,
  allowedRoles: string[],
): Promise<string[]> {
  const { data, error } = await context.supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", context.userId);

  if (error) {
    throw new Error("Unable to verify your account permissions.");
  }

  const roles = (data ?? []).map((item) => item.role);
  if (!roles.some((role) => allowedRoles.includes(role))) {
    throw new Error("You do not have permission to use this AI feature.");
  }

  return roles;
}

/**
 * Loads ranking inputs only after the caller's verified session can read the
 * requested job under the database's company-management RLS policies.
 * Applicant and profile records are then loaded server-side, never trusted
 * from the browser payload.
 */
export async function getAuthorizedJobApplicants(
  accessToken: string,
  jobId: string,
) {
  const context = await requireAuthenticatedAiUser(accessToken);
  const roles = await requireAiRole(context, [
    "employer",
    "recruiter",
    "admin",
    "super_admin",
  ]);

  const { data: job, error: jobError } = await context.supabase
    .from("jobs")
    .select("id, company_id, title, description, requirements, location, experience_level")
    .eq("id", jobId)
    .maybeSingle();

  if (jobError || !job) {
    // Do not reveal whether another company's job exists.
    throw new Error("You cannot access applicants for this job.");
  }

  const { data: applications, error: applicationsError } = await supabaseAdmin
    .from("applications")
    .select("id, applicant_id, cover_letter, resume_path, status, applied_at")
    .eq("job_id", job.id)
    .order("applied_at", { ascending: false })
    .limit(20);

  if (applicationsError) {
    throw new Error("Unable to load applicants for this job.");
  }

  const applicantIds = [...new Set((applications ?? []).map((item) => item.applicant_id))];
  if (applicantIds.length === 0) {
    return { job, candidates: [] };
  }

  const [profilesResult, skillsResult] = await Promise.all([
    supabaseAdmin
      .from("profiles")
      .select("id, full_name, headline, bio, location, phone")
      .in("id", applicantIds),
    supabaseAdmin
      .from("user_skills")
      .select("user_id, skill, proficiency")
      .in("user_id", applicantIds),
  ]);

  if (profilesResult.error || skillsResult.error) {
    throw new Error("Unable to load applicant profiles for ranking.");
  }

  const profiles = new Map((profilesResult.data ?? []).map((profile) => [profile.id, profile]));
  const skills = new Map<string, string[]>();
  for (const item of skillsResult.data ?? []) {
    const current = skills.get(item.user_id) ?? [];
    current.push(item.skill + (item.proficiency ? ` (${item.proficiency})` : ""));
    skills.set(item.user_id, current);
  }

  const candidates = (applications ?? []).map((application) => {
    const profile = profiles.get(application.applicant_id);
    return {
      applicant_id: application.applicant_id,
      full_name: profile?.full_name ?? "Applicant",
      headline: profile?.headline ?? "",
      bio: profile?.bio ?? "",
      location: profile?.location ?? "",
      phone: profile?.phone ?? "",
      skills: skills.get(application.applicant_id) ?? [],
      cover_letter: application.cover_letter ?? "",
      application_status: application.status,
      resume_available: Boolean(application.resume_path),
    };
  });

  return { job, candidates };
}
