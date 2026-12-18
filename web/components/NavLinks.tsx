"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Main navigation links; marks the current section with aria-current (also styled). */
export function NavLinks({ items }: { items: readonly { href: string; label: string }[] }) {
  const path = usePathname() || "/";
  return (
    <ul>
      {items.map((item) => {
        const current = path === item.href || path.startsWith(`${item.href}/`);
        return (
          <li key={item.href}>
            <Link href={item.href} aria-current={current ? "page" : undefined}>
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
