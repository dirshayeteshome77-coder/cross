import type { ReactNode } from "react";
import { AuthGate } from "@/components/auth-gate";
import { SidebarNav } from "@/components/sidebar-nav";
import { SignOutButton } from "@/components/sign-out-button";

export default function AppLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <AuthGate>
      <div className="shell-bg">
        <div className="app-shell">
          <aside className="sidebar">
            <div className="brand-block">
              <div aria-hidden="true" className="brand-mark">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  alt=""
                  className="brand-logo"
                  src="/brand/crossroads-international-logo.svg"
                />
              </div>
              <div>
                <h1>CROSS</h1>
                <p>Central Repository for Organized Stories & Support</p>
              </div>
            </div>

            <SidebarNav />

            <div className="sidebar-footer">
              <div className="sidebar-note">
                CROSS now uses Supabase session auth for `/app/*` access.
                Feature modules will continue to expand slice by slice.
              </div>
              <SignOutButton />
            </div>
          </aside>

          <main className="main-panel">{children}</main>
        </div>
      </div>
    </AuthGate>
  );
}
