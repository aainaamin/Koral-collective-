"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

export function AnalyticsTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname.startsWith("/admin") || pathname.startsWith("/api")) return;
    const search = new URLSearchParams(window.location.search);
    const attribution = new URLSearchParams();
    for (const key of ["utm_source", "utm_medium", "utm_campaign", "gclid", "gbraid", "wbraid"]) {
      const value = search.get(key);
      if (value) attribution.set(key, value);
    }
    const query = attribution.toString();
    const endpoint = query ? `/api/analytics?${query}` : "/api/analytics";
    void fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: pathname, referrer: document.referrer, screenWidth: window.screen.width, screenHeight: window.screen.height }),
      keepalive: true,
    }).catch(() => undefined);
  }, [pathname]);

  return null;
}
