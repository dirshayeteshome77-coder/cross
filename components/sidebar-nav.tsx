"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { appNavItems } from "@/lib/navigation";

export function SidebarNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Primary">
      <ul className="nav-list">
        {appNavItems.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <li key={item.href}>
              <Link
                className={`nav-link ${isActive ? "nav-link-active" : ""}`}
                href={item.href}
              >
                <span className="nav-badge" aria-hidden="true">
                  {item.badge}
                </span>
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
