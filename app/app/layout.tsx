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
                C
              </div>
              <div>
                <h1>CROSS</h1>
                <p>Central Repository for Organized Stories & Support</p>
              </div>
            </div>

            <SidebarNav />

            <div className="sidebar-footer">
              <div className="sidebar-note">
                Slice 1 includes the app shell, mock access control, and route
                placeholders only.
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
