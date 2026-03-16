import { createClient } from "@supabase/supabase-js";
import { requirePublicEnv } from "@/lib/env";
import type { Database } from "@/lib/supabase/types";

function requireServerEnv(name: "SUPABASE_SERVICE_ROLE_KEY") {
  const value = process.env[name]?.trim() ?? "";

  if (!value) {
    throw new Error(`Missing required server environment variable: ${name}.`);
  }

  return value;
}

export function getSupabaseServerAnonClient() {
  return createClient<Database>(
    requirePublicEnv("supabaseUrl"),
    requirePublicEnv("supabaseAnonKey"),
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  );
}

export function getSupabaseServerServiceRoleClient() {
  return createClient<Database>(
    requirePublicEnv("supabaseUrl"),
    requireServerEnv("SUPABASE_SERVICE_ROLE_KEY"),
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  );
}

