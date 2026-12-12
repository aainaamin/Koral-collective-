import type { ReactNode } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { isAdminPageSession } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  if (!(await isAdminPageSession())) return children;
  return <AdminShell>{children}</AdminShell>;
}
