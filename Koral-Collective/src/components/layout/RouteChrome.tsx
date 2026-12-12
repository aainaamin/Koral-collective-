"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

export function RouteChrome({ children, header, footer }: { children: ReactNode; header: ReactNode; footer: ReactNode }) {
  const pathname = usePathname();
  const isAdmin = pathname.startsWith("/admin");
  return <>
    {isAdmin ? null : header}
    <main id="main-content">{children}</main>
    {isAdmin ? null : footer}
  </>;
}
