import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest, isSameOriginRequest } from "@/lib/admin-auth";
import { getDb } from "@/lib/db";
import { trackedLinks } from "@/lib/db/schema";
import { desc } from "drizzle-orm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const links = await getDb().select().from(trackedLinks).orderBy(desc(trackedLinks.createdAt));
    return NextResponse.json({ links }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Could not load tracked links." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Request origin could not be verified." }, { status: 403 });
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Link details are invalid." }, { status: 400 });
  const input = body as Record<string, unknown>;
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const source = typeof input.source === "string" ? input.source.trim() : "";
  const destination = typeof input.destination === "string" ? input.destination.trim() : "";
  if (!name || name.length > 100 || !source || source.length > 80 || !destination || destination.length > 1000) {
    return NextResponse.json({ error: "Add a name, source, and destination within the allowed lengths." }, { status: 400 });
  }
  if (destination.startsWith("/") && !destination.startsWith("//")) {
    // Relative site paths are allowed.
  } else {
    try {
      const url = new URL(destination);
      if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Invalid protocol");
    } catch {
      return NextResponse.json({ error: "Destination must be a site path or an HTTP(S) URL." }, { status: 400 });
    }
  }
  try {
    const [link] = await getDb().insert(trackedLinks).values({
      slug: randomBytes(5).toString("base64url").toLowerCase(), name, source, destination,
    }).returning();
    return NextResponse.json({ link }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Could not create this tracked link." }, { status: 500 });
  }
}
