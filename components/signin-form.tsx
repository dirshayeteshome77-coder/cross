"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type SignInFormProps = {
  nextPath?: string;
};

export function SignInForm({ nextPath }: SignInFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);

  const targetPath =
    nextPath && nextPath.startsWith("/app/") ? nextPath : "/app/home";

  useEffect(() => {
    let isActive = true;

    void supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!isActive || error) {
          return;
        }

        if (data.session) {
          router.replace(targetPath);
        }
      })
      .catch(() => undefined);

    return () => {
      isActive = false;
    };
  }, [router, supabase, targetPath]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      router.replace(targetPath);
      router.refresh();
    } catch {
      setErrorMessage(
        "Authentication failed due to a network or configuration error.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form className="signin-form" onSubmit={handleSubmit}>
      <div className="field">
        <label htmlFor="email">Email</label>
        <input
          autoComplete="email"
          id="email"
          onChange={(event) => setEmail(event.target.value)}
          placeholder="dirshaye@example.org"
          required
          type="email"
          value={email}
        />
      </div>

      <div className="field">
        <label htmlFor="password">Password</label>
        <input
          autoComplete="current-password"
          id="password"
          minLength={8}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Enter your password"
          required
          type="password"
          value={password}
        />
      </div>

      <p className="helper">
        Sign in with the email/password account created for CROSS.
      </p>

      {errorMessage ? (
        <div className="upload-alert upload-alert-error" role="alert">
          <strong>Authentication failed.</strong>
          <span>{errorMessage}</span>
        </div>
      ) : null}

      <button className="button-primary" disabled={isSubmitting} type="submit">
        {isSubmitting ? "Signing in..." : "Sign in"}
      </button>
    </form>
  );
}
