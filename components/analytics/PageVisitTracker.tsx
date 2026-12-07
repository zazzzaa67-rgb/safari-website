"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

export function PageVisitTracker() {
  const pathname = usePathname();
  const lastTracked = useRef("");

  useEffect(() => {
    if (!pathname || pathname === lastTracked.current || pathname.startsWith("/admin") || pathname.startsWith("/login")) return;
    lastTracked.current = pathname;
    void fetch("/api/analytics/visit", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ path: pathname }),
      keepalive: true,
    }).catch(() => undefined);
  }, [pathname]);

  return null;
}
