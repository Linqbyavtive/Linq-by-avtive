import { createBrowserClient } from "@supabase/ssr";
import { isSupabaseClientConfigValid } from "@/lib/auth/login-errors";

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL ??
  process.env.SUPABASE_URL ??
  "https://placeholder-project.supabase.co";
const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  process.env.SUPABASE_PUBLISHABLE_KEY ??
  process.env.SUPABASE_ANON_KEY ??
  "placeholder-anon-key";

export function isSupabaseBrowserConfigured() {
  return isSupabaseClientConfigValid(supabaseUrl, supabaseKey);
}

export function createClient() {
  return createBrowserClient(supabaseUrl, supabaseKey);
}
