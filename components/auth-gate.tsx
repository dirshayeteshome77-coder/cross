"use client";

import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type AuthGateProps = {
  children: ReactNode;
};

export function AuthGate({ children }: AuthGateProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [authState, setAuthState] = useState<
    "checking" | "authenticated" | "unauthenticated"
  >("checking");

  useEffect(() => {
    let isActive = true;
    const supabase = getSupabaseBrowserClient();

    const applySession = (session: unknown) => {
      if (!isActive) {
        return;
      }

      setAuthState(session ? "authenticated" : "unauthenticated");
    };

    void supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (error) {
          applySession(null);
          return;
        }

        applySession(data.session);
      })
      .catch(() => {
        applySession(null);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      applySession(session);
    });

    return () => {
      isActive = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (authState === "unauthenticated") {
      router.replace(`/signin?next=${encodeURIComponent(pathname)}`);
    }
  }, [authState, pathname, router]);

  if (authState !== "authenticated") {
    return <div className="auth-check">Checking session...</div>;
  }

  return <>{children}</>;
}
