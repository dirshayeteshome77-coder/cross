import { getSupabaseServerAnonClient } from "@/lib/supabase/server";

type RequireApiUserSuccess = {
  userId: string;
};

type RequireApiUserFailure = {
  response: Response;
};

export function extractBearerToken(authHeader: string | null): string | null {
  const headerValue = authHeader ?? "";
  const prefix = "Bearer ";

  if (!headerValue.startsWith(prefix)) {
    return null;
  }

  const token = headerValue.slice(prefix.length).trim();
  return token.length > 0 ? token : null;
}

function unauthorized(message: string) {
  return {
    response: Response.json({ error: message }, { status: 401 }),
  } satisfies RequireApiUserFailure;
}

export async function requireApiUser(
  request: Request,
): Promise<RequireApiUserSuccess | RequireApiUserFailure> {
  const accessToken = extractBearerToken(request.headers.get("authorization"));

  if (!accessToken) {
    return unauthorized("Missing bearer token.");
  }

  const supabase = getSupabaseServerAnonClient();
  const { data, error } = await supabase.auth.getUser(accessToken);

  if (error || !data.user) {
    return unauthorized("Invalid or expired session token.");
  }

  return {
    userId: data.user.id,
  };
}
