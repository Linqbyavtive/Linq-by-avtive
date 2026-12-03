export type ClassifiedLoginErrorType =
  | "email_not_confirmed"
  | "rate_limited"
  | "config_mismatch"
  | "account_disabled"
  | "service_unavailable"
  | "invalid_credentials"
  | "validation_error"
  | "general";

export type ClassifiedLoginError = {
  type: ClassifiedLoginErrorType;
  userMessage: string;
  shouldAttemptLegacyMigration: boolean;
};

export type SupabaseAuthErrorLike = {
  message?: string;
  code?: string;
  status?: number;
};

export function isSupabaseClientConfigValid(url?: string, key?: string): boolean {
  const cleanUrl = (url || "").trim();
  const cleanKey = (key || "").trim();
  if (!cleanUrl || !cleanKey) return false;
  if (cleanUrl.includes("placeholder-project.supabase.co")) return false;
  if (cleanKey.includes("placeholder-anon-key")) return false;
  try {
    const parsed = new URL(cleanUrl);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function classifySupabaseError(errObj?: SupabaseAuthErrorLike | null): ClassifiedLoginError {
  const msg = (errObj?.message || "").toLowerCase();
  const code = (errObj?.code || "").toLowerCase();
  const status = errObj?.status;

  if (
    code === "config_mismatch" ||
    code === "invalid_api_key" ||
    code === "email_provider_disabled" ||
    msg.includes("invalid api key") ||
    msg.includes("no api key found") ||
    msg.includes("project not found") ||
    msg.includes("email logins are disabled") ||
    msg.includes("supabase public client environment variables are not configured")
  ) {
    return {
      type: "config_mismatch",
      userMessage: "Authentication service configuration mismatch. Please contact support.",
      shouldAttemptLegacyMigration: false,
    };
  }

  if (code === "email_not_confirmed" || msg.includes("email not confirmed")) {
    return {
      type: "email_not_confirmed",
      userMessage: "Your email address is not verified yet. Please check your inbox.",
      shouldAttemptLegacyMigration: true,
    };
  }

  if (
    status === 429 ||
    code === "over_request_rate_limit" ||
    code === "over_email_send_rate_limit" ||
    msg.includes("rate limit") ||
    msg.includes("too many requests")
  ) {
    return {
      type: "rate_limited",
      userMessage: "Too many login attempts. Please wait a moment and try again.",
      shouldAttemptLegacyMigration: false,
    };
  }

  if (
    code === "user_banned" ||
    msg.includes("user is banned") ||
    msg.includes("account disabled")
  ) {
    return {
      type: "account_disabled",
      userMessage: "This account is currently restricted. Please contact support.",
      shouldAttemptLegacyMigration: false,
    };
  }

  if (
    (typeof status === "number" && status >= 500) ||
    msg.includes("fetch failed") ||
    msg.includes("network") ||
    msg.includes("failed to fetch") ||
    msg.includes("service unavailable") ||
    msg.includes("timed out") ||
    msg.includes("timeout")
  ) {
    return {
      type: "service_unavailable",
      userMessage: "Authentication service is temporarily unavailable. Please check your connection and try again.",
      shouldAttemptLegacyMigration: false,
    };
  }

  if (
    code === "invalid_credentials" ||
    code === "invalid_grant" ||
    msg.includes("invalid login credentials") ||
    msg.includes("invalid credentials") ||
    (status === 400 && !code && !msg)
  ) {
    return {
      type: "invalid_credentials",
      userMessage: "Incorrect email or password.",
      shouldAttemptLegacyMigration: true,
    };
  }

  if (
    status === 400 ||
    code === "validation_failed" ||
    code === "bad_json" ||
    msg.includes("validation failed") ||
    msg.includes("missing email")
  ) {
    return {
      type: "validation_error",
      userMessage: errObj?.message || "Invalid sign-in request. Please verify your email and password format.",
      shouldAttemptLegacyMigration: false,
    };
  }

  return {
    type: "general",
    userMessage: errObj?.message || "Sign-in failed. Please try again.",
    shouldAttemptLegacyMigration: false,
  };
}

export function classifyLegacyMigrationFailure(
  status: number,
  payloadError?: string,
  fallbackMessage = "Incorrect email or password.",
): { handledAsError: boolean; userMessage: string } {
  const cleaned = typeof payloadError === "string" ? payloadError.trim() : "";

  if (status === 401) {
    return {
      handledAsError: false,
      userMessage: fallbackMessage,
    };
  }

  if (status === 429) {
    return {
      handledAsError: true,
      userMessage: cleaned || "Too many login attempts. Please wait a moment and try again.",
    };
  }

  if (status === 403) {
    return {
      handledAsError: true,
      userMessage: cleaned || "Security check failed. Please refresh the page and try again.",
    };
  }

  if (status === 503) {
    return {
      handledAsError: true,
      userMessage: cleaned || "Authentication service is temporarily unavailable. Please try again shortly.",
    };
  }

  if (status >= 500) {
    return {
      handledAsError: true,
      userMessage: cleaned || "Could not synchronize authentication credentials. Please try again shortly or contact support.",
    };
  }

  if (status === 400 || status === 422) {
    return {
      handledAsError: true,
      userMessage: cleaned || "Please enter a valid email address and password.",
    };
  }

  return {
    handledAsError: true,
    userMessage: cleaned || "Authentication service is temporarily unavailable. Please try again shortly.",
  };
}
