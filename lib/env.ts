const publicEnv = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  powerBiEmbedUrl: process.env.NEXT_PUBLIC_POWERBI_EMBED_URL ?? "",
} as const;

export type PublicEnvKey = keyof typeof publicEnv;

export function getPublicEnv() {
  return publicEnv;
}

export function isPublicEnvConfigured(key: PublicEnvKey) {
  return publicEnv[key].trim().length > 0;
}

export function getEnvChecklist() {
  return [
    {
      key: "supabaseUrl" as const,
      label: "Supabase URL",
      configured: isPublicEnvConfigured("supabaseUrl"),
    },
    {
      key: "supabaseAnonKey" as const,
      label: "Supabase anon key",
      configured: isPublicEnvConfigured("supabaseAnonKey"),
    },
    {
      key: "powerBiEmbedUrl" as const,
      label: "Power BI embed URL",
      configured: isPublicEnvConfigured("powerBiEmbedUrl"),
    },
  ];
}

export function requirePublicEnv(key: PublicEnvKey) {
  const value = publicEnv[key].trim();

  if (!value) {
    throw new Error(`Missing required public environment variable for ${key}.`);
  }

  return value;
}
