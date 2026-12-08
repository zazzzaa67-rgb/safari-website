"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef } from "react";

const navigation = [
  { href: "/admin/overview", label: "نظرة عامة", icon: "⌂" },
  { href: "/admin/programs", label: "البرامج والرحلات", icon: "✦" },
  { href: "/admin/programs#company-portfolio", label: "أعمال الشركة", icon: "▧" },
  { href: "/admin/inquiries", label: "استفسارات العملاء", icon: "✉" },
  { href: "/admin/settings", label: "إعدادات الشركة", icon: "⚙" },
];

export function AdminNavigation() {
  const pathname = usePathname();
  const router = useRouter();
  const prefetched = useRef(new Set<string>());

  function prefetch(href: string) {
    const route = href.split("#")[0];
    if (prefetched.current.has(route)) return;
    prefetched.current.add(route);
    router.prefetch(route);
  }

  return <nav className="workspace-navigation" aria-label="قائمة مساحة الشركة">
    {navigation.map((item) => {
      const route = item.href.split("#")[0];
      const active = !item.href.includes("#") && (pathname === route || pathname.startsWith(`${route}/`));
      return <Link
        href={item.href}
        key={item.href}
        prefetch={false}
        aria-current={active ? "page" : undefined}
        className={active ? "is-active" : undefined}
        onMouseEnter={() => prefetch(item.href)}
        onFocus={() => prefetch(item.href)}
        onTouchStart={() => prefetch(item.href)}
      >
        <span aria-hidden="true">{item.icon}</span>{item.label}
      </Link>;
    })}
  </nav>;
}
