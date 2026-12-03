import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthUserByEmail } from "@/lib/auth-db";
import { getSupabaseAdminClient, getSupabaseProjectHostDiagnostics } from "@/utils/supabase/admin";
import { isSupabaseClientConfigValid } from "@/lib/auth/login-errors";
import { logger } from "@/lib/logger-server";

const diagnoseQuerySchema = z.object({
  email: z.string().trim().toLowerCase().email().optional(),
});

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const parsed = diagnoseQuerySchema.safeParse({ email: searchParams.get("email") || undefined });
  const email = parsed.success ? parsed.data.email : undefined;

  const diagnostics: Record<string, unknown> = {};

  // 1. Supabase public client configuration (browser)
  diagnostics.supabase_public_client = {
    configured: isSupabaseClientConfigValid(
      process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
        process.env.SUPABASE_PUBLISHABLE_KEY,
    ),
    url_present: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL),
    anon_key_present: Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
        process.env.SUPABASE_PUBLISHABLE_KEY,
    ),
  };

  // 2. Supabase Admin client configuration (server)
  const adminClient = getSupabaseAdminClient();
  const hostDiag = getSupabaseProjectHostDiagnostics();
  diagnostics.supabase_admin = {
    configured: Boolean(adminClient),
    secret_key_present: Boolean(
      process.env.SUPABASE_SECRET_KEY ||
        process.env.SUPABASE_SERVICE_ROLE_KEY ||
        process.env.SUPABASE_SERVICE_KEY,
    ),
    public_host: hostDiag.publicHost,
    server_host: hostDiag.serverHost,
    hosts_consistent: hostDiag.isConsistent,
  };

  // 3. Database / Neon configuration
  diagnostics.database = {
    database_url_present: Boolean(process.env.DATABASE_URL),
    password_pepper_present: Boolean(process.env.PASSWORD_PEPPER),
  };

  // 4. Legacy user lookup (if email provided)
  if (email) {
    try {
      const legacyUser = await getAuthUserByEmail(email);
      diagnostics.legacy_user = {
        found: Boolean(legacyUser),
        has_password_hash: Boolean(legacyUser?.password_hash),
        user_id: legacyUser?.user_id ?? null,
        role: legacyUser?.role ?? null,
      };
    } catch (err) {
      diagnostics.legacy_user = {
        error: err instanceof Error ? err.message : String(err),
      };
      logger.error(
        { stage: "diagnose_legacy_user", email, err: err instanceof Error ? err.message : String(err) },
        "Error looking up legacy user during diagnosis",
      );
    }
  }

  logger.info({ stage: "auth_diagnose", email, diagnostics }, "Auth configuration diagnosis");

  return NextResponse.json({ ok: true, diagnostics });
}
