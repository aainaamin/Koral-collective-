import { redirect } from "next/navigation";

import { isAdminPageSession } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export default async function SchedulePage() {
  if (!(await isAdminPageSession())) redirect("/admin/login");
  redirect("/admin/schedule");
}
