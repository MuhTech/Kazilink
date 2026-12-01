// Optional Lovable OAuth bridge. Email/password authentication is handled by Supabase.
import { createLovableAuth } from "@lovable.dev/cloud-auth-js";
import { supabase } from "../supabase/client";

const lovableAuth = createLovableAuth();

type SignInOptions = {
  redirect_uri?: string;
  extraParams?: Record<string, string>;
};

export const lovable = {
  auth: {
    signInWithOAuth: async (
      provider: "google" | "apple" | "microsoft" | "lovable",
      opts?: SignInOptions,
    ) => {
      if (!import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) {
        return {
          error: new Error(
            "OAuth sign-in requires Supabase configuration. Configure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY first.",
          ),
        };
      }

      const result = await lovableAuth.signInWithOAuth(provider, {
        redirect_uri: opts?.redirect_uri,
        extraParams: { ...opts?.extraParams },
      });

      if (result.redirected || result.error) return result;

      try {
        await supabase.auth.setSession(result.tokens);
      } catch (error) {
        return { error: error instanceof Error ? error : new Error(String(error)) };
      }

      return result;
    },
  },
};
