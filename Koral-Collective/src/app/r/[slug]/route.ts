import { NextRequest, NextResponse } from "next/server";
import { analyticsAttribution } from "@/lib/analytics";
import { eventIdentity, isAutomatedUserAgent, setAnalyticsCookies, shouldTrackRequest } from "@/lib/analytics";
import { getDb } from "@/lib/db";
import { analyticsEvents, trackedLinks } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  try {
    const [link] = await getDb().select().from(trackedLinks).where(eq(trackedLinks.slug, slug)).limit(1);
    if (!link) return new NextResponse("This tracked link does not exist.", { status: 404 });
    const destination = link.destination.startsWith("/") ? new URL(link.destination, request.url) : new URL(link.destination);
    const response = NextResponse.redirect(destination, 307);
    if (shouldTrackRequest(request) && !isAutomatedUserAgent(request.headers.get("user-agent") || "")) {
      try {
        const attribution = analyticsAttribution(request, undefined, undefined, link.source);
        const identity = eventIdentity(request);
        await getDb().insert(analyticsEvents).values({
          ...attribution,
          utmSource: attribution.utmSource || link.source,
          visitorHash: identity.visitorHash,
          sessionHash: identity.sessionHash,
          trackedLinkId: link.id,
          eventType: "link_click",
          path: request.nextUrl.pathname,
        });
        setAnalyticsCookies(response, identity, link.id);
      } catch {
        // Preserve the destination redirect when analytics storage is unavailable.
      }
    }
    return response;
  } catch {
    return new NextResponse("This tracked link is temporarily unavailable.", { status: 503 });
  }
}
