"use client";

import type { ReactNode } from "react";
import { useEffect, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  getMockAuthSnapshot,
  subscribeToMockAuth,
} from "@/lib/mock-auth";

type AuthGateProps = {
  children: ReactNode;
};

export function AuthGate({ children }: AuthGateProps) {
  const pathname = usePathname();
  const router = useRouter();
  const isAllowed = useSyncExternalStore(
    subscribeToMockAuth,
    getMockAuthSnapshot,
    () => false,
  );

  useEffect(() => {
    if (!isAllowed) {
      router.replace(`/signin?next=${encodeURIComponent(pathname)}`);
    }
  }, [isAllowed, pathname, router]);

  if (!isAllowed) {
    return <div className="auth-check">Checking session...</div>;
  }

  return <>{children}</>;
}
