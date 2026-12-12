import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

import { isSameOriginRequest } from "@/lib/admin-auth";
import { getDb } from "@/lib/db";
import { reviews } from "@/lib/db/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_LENGTH = 1000;

// Public: only published reviews are ever returned.
export async function GET() {
  try {
    const rows = await getDb()
      .select({ id: reviews.id, text: reviews.text })
      .from(reviews)
      .where(eq(reviews.isPublished, true))
      .orderBy(desc(reviews.createdAt));
    return NextResponse.json({ reviews: rows }, { headers: { "Cache-Control": "public, max-age=0, must-revalidate" } });
  } catch {
    return NextResponse.json({ error: "Could not load reviews." }, { status: 500 });
  }
}

// Public: anyone can submit. New reviews are saved unpublished until an admin publishes them.
export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Request origin could not be verified." }, { status: 403 });
  }

  let input: unknown;
  try { input = await request.json(); } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const body = input && typeof input === "object" ? (input as Record<string, unknown>) : {};

  // Hidden trap field: real visitors never fill it. Pretend success so bots learn nothing.
  if (typeof body.website === "string" && body.website.trim()) {
    return NextResponse.json({ ok: true }, { status: 201 });
  }

  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text) return NextResponse.json({ error: "Please write a few words about your walk." }, { status: 400 });
  if (text.length > MAX_LENGTH) {
    return NextResponse.json({ error: `Please keep your review to ${MAX_LENGTH} characters or fewer.` }, { status: 400 });
  }

  try {
    await getDb().insert(reviews).values({ text });
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not save your review. Please try again." }, { status: 500 });
  }
}
