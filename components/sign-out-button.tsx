"use client";

import { useRouter } from "next/navigation";
import { setMockAuthed } from "@/lib/mock-auth";

export function SignOutButton() {
  const router = useRouter();

  const handleSignOut = () => {
    setMockAuthed(false);
    router.replace("/signin");
  };

  return (
    <button className="button-secondary" onClick={handleSignOut} type="button">
      Sign out
    </button>
  );
}
