import { NextRequest, NextResponse } from "next/server";
import { analyticsAttribution, eventIdentity, isAutomatedUserAgent, LINK_COOKIE, setAnalyticsCookies, shouldTrackRequest, validScreenDimension } from "@/lib/analytics";
import { isSameOriginRequest } from "@/lib/admin-auth";
import { getDb } from "@/lib/db";
import { analyticsEvents, trackedLinks } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    if (!isSameOriginRequest(request)) return NextResponse.json({ recorded: false }, { status: 403 });
    if (!shouldTrackRequest(request)) return NextResponse.json({ recorded: false, reason: "development" }, { status: 202 });
    const body: unknown = await request.json();
    if (!body || typeof body !== "object") return NextResponse.json({ recorded: false }, { status: 400 });
    const { path, referrer, screenWidth, screenHeight } = body as { path?: unknown; referrer?: unknown; screenWidth?: unknown; screenHeight?: unknown };
    if (typeof path !== "string" || !path.startsWith("/") || path.length > 500 || path.startsWith("//")) {
      return NextResponse.json({ recorded: false }, { status: 400 });
    }
    const userAgent = request.headers.get("user-agent") || "";
    if (isAutomatedUserAgent(userAgent)) return NextResponse.json({ recorded: false, reason: "automated" }, { status: 202 });
    const safeReferrer = typeof referrer === "string" && referrer.length <= 2000 ? referrer : undefined;
    const linkCookie = request.cookies.get(LINK_COOKIE)?.value;
    const validLinkId = linkCookie && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(linkCookie) ? linkCookie : null;
    const db = getDb();
    const [campaignLink] = validLinkId
      ? await db.select({ id: trackedLinks.id, source: trackedLinks.source }).from(trackedLinks).where(eq(trackedLinks.id, validLinkId)).limit(1)
      : [];
    const attribution = analyticsAttribution(request, safeReferrer, userAgent, campaignLink?.source);
    const identity = eventIdentity(request);
    await db.insert(analyticsEvents).values({
      ...attribution,
      utmSource: attribution.utmSource || campaignLink?.source || null,
      trackedLinkId: campaignLink?.id || null,
      visitorHash: identity.visitorHash,
      sessionHash: identity.sessionHash,
      screenWidth: validScreenDimension(screenWidth),
      screenHeight: validScreenDimension(screenHeight),
      path,
      eventType: "page_view",
    });
    const response = NextResponse.json({ recorded: true }, { headers: { "Cache-Control": "no-store" } });
    setAnalyticsCookies(response, identity);
    return response;
  } catch {
    return NextResponse.json({ recorded: false }, { status: 503 });
  }
}
