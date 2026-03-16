"use client";

import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type AuthenticatedFetchOptions = {
  method: "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown | FormData;
};

export function normalizeApiErrorMessage(
  rawMessage: string | null | undefined,
  status: number,
) {
  const message = rawMessage?.trim() ?? "";

  if (
    status === 401 ||
    /session|jwt|token/i.test(message) && /expired|missing|invalid/i.test(message)
  ) {
    return "Your session is missing or expired. Sign in again.";
  }

  if (
    status === 403 ||
    /permission denied|row-level security|forbidden|not authorized/i.test(message)
  ) {
    return "You do not have permission to do that.";
  }

  if (status === 404) {
    return "The requested item could not be found.";
  }

  if (/duplicate key|already exists/i.test(message)) {
    return "That item already exists. Rename it or update the existing record.";
  }

  if (/failed to fetch|networkerror|network request failed/i.test(message)) {
    return "The app could not reach the server. Check the connection and try again.";
  }

  if (status >= 500) {
    return "The server could not complete that request. Try again.";
  }

  if (message) {
    return message;
  }

  return `Request failed with status ${status}.`;
}

function readErrorMessage(payload: unknown, status: number) {
  let rawMessage: string | null = null;

  if (payload && typeof payload === "object") {
    if ("error" in payload) {
      rawMessage = String((payload as { error: unknown }).error);
    } else if ("message" in payload) {
      rawMessage = String((payload as { message: unknown }).message);
    }
  }

  return normalizeApiErrorMessage(rawMessage, status);
}

export async function authenticatedJsonFetch<T>(
  input: string,
  options: AuthenticatedFetchOptions,
): Promise<T> {
  const supabase = getSupabaseBrowserClient();
  const { data, error } = await supabase.auth.getSession();

  if (error || !data.session?.access_token) {
    throw new Error("Your session is missing or expired. Sign in again.");
  }

  const isMultipart = options.body instanceof FormData;
  const requestBody: BodyInit | undefined =
    options.body === undefined
      ? undefined
      : options.body instanceof FormData
        ? options.body
        : JSON.stringify(options.body);

  const response = await fetch(input, {
    method: options.method,
    headers: isMultipart
      ? {
          Authorization: `Bearer ${data.session.access_token}`,
        }
      : {
          "Content-Type": "application/json",
          Authorization: `Bearer ${data.session.access_token}`,
        },
    body: requestBody,
  });

  let payload: unknown = null;

  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    throw new Error(readErrorMessage(payload, response.status));
  }

  return payload as T;
}
