import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

import { isAdminRequest, isSameOriginRequest } from "@/lib/admin-auth";
import { getDb } from "@/lib/db";
import { reviews } from "@/lib/db/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

async function readBody(request: NextRequest) {
  try {
    const input = await request.json();
    return input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const rows = await getDb().select().from(reviews).orderBy(desc(reviews.createdAt));
    return NextResponse.json({ reviews: rows }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Could not load reviews." }, { status: 500 });
  }
}

// Publish or unpublish: body { id, isPublished }
export async function PATCH(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Request origin could not be verified." }, { status: 403 });
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const body = await readBody(request);
  if (!body) return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  if (!isUuid(body.id)) return NextResponse.json({ error: "Invalid review id." }, { status: 400 });
  if (typeof body.isPublished !== "boolean") return NextResponse.json({ error: "Choose whether this review is published." }, { status: 400 });

  try {
    const [updated] = await getDb().update(reviews).set({ isPublished: body.isPublished }).where(eq(reviews.id, body.id)).returning();
    if (!updated) return NextResponse.json({ error: "Review not found." }, { status: 404 });
    return NextResponse.json({ review: updated }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Could not update this review." }, { status: 500 });
  }
}

// Delete: body { id }
export async function DELETE(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Request origin could not be verified." }, { status: 403 });
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const body = await readBody(request);
  if (!body) return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  if (!isUuid(body.id)) return NextResponse.json({ error: "Invalid review id." }, { status: 400 });

  try {
    const [deleted] = await getDb().delete(reviews).where(eq(reviews.id, body.id)).returning({ id: reviews.id });
    if (!deleted) return NextResponse.json({ error: "Review not found." }, { status: 404 });
    return new NextResponse(null, { status: 204, headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Could not delete this review." }, { status: 500 });
  }
}
