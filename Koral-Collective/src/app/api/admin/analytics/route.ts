import { NextRequest, NextResponse } from "next/server";
import { and, asc, count, countDistinct, desc, eq, gte, isNotNull, lt, sql } from "drizzle-orm";
import { isAdminRequest } from "@/lib/admin-auth";
import { getDb } from "@/lib/db";
import { analyticsEvents, trackedLinks } from "@/lib/db/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function validDate(value: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.valueOf()) || date.toISOString().slice(0, 10) !== value ? null : value;
}

function midnightInTimezone(date: string, timezone: string) {
  const [year, month, day] = date.split("-").map(Number);
  const target = Date.UTC(year, month - 1, day);
  let guess = target;
  for (let index = 0; index < 3; index += 1) {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
    }).formatToParts(new Date(guess));
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    const asUtc = Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day), Number(values.hour), Number(values.minute), Number(values.second));
    guess += target - asUtc;
  }
  return new Date(guess);
}

export async function GET(request: NextRequest) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const timezone = request.nextUrl.searchParams.get("timezone") || "UTC";
    try { new Intl.DateTimeFormat("en", { timeZone: timezone }); } catch {
      return NextResponse.json({ error: "Select a valid reporting timezone." }, { status: 400 });
    }
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    const startDate = validDate(request.nextUrl.searchParams.get("from")) || today;
    const endDate = validDate(request.nextUrl.searchParams.get("to")) || today;
    if (startDate > endDate) return NextResponse.json({ error: "The start date must be on or before the end date." }, { status: 400 });
    const span = (Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) / 86_400_000;
    if (span > 365) return NextResponse.json({ error: "Choose a date range of one year or less." }, { status: 400 });
    const start = midnightInTimezone(startDate, timezone);
    const end = midnightInTimezone(new Date(Date.parse(`${endDate}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10), timezone);
    const period = and(gte(analyticsEvents.createdAt, start), lt(analyticsEvents.createdAt, end));
    const realTraffic = sql`lower(coalesce(${analyticsEvents.source}, '')) not in ('localhost', '127.0.0.1', '::1', '0.0.0.0', 'host.docker.internal')
      and lower(coalesce(${analyticsEvents.source}, '')) not like '%.local'
      and lower(coalesce(${analyticsEvents.source}, '')) not like '%.localhost'
      and lower(coalesce(${analyticsEvents.source}, '')) not like '%.test'
      and lower(coalesce(${analyticsEvents.referrerDomain}, '')) not in ('localhost', '127.0.0.1', '::1', '0.0.0.0', 'host.docker.internal')
      and lower(coalesce(${analyticsEvents.referrerDomain}, '')) not like '%.local'
      and lower(coalesce(${analyticsEvents.referrerDomain}, '')) not like '%.localhost'
      and lower(coalesce(${analyticsEvents.referrerDomain}, '')) not like '%.test'
      and ${analyticsEvents.device} <> 'Bot / preview'`;
    const pageViews = and(period, eq(analyticsEvents.eventType, "page_view"), realTraffic);
    const clicks = and(period, eq(analyticsEvents.eventType, "link_click"), realTraffic);
    const db = getDb();
    const day = sql<string>`to_char(date_trunc('day', ${analyticsEvents.createdAt} AT TIME ZONE ${timezone}), 'YYYY-MM-DD')`;

    const firstVisits = db.select({ visitorHash: analyticsEvents.visitorHash })
      .from(analyticsEvents)
      .where(and(eq(analyticsEvents.eventType, "page_view"), isNotNull(analyticsEvents.visitorHash)))
      .groupBy(analyticsEvents.visitorHash)
      .having(and(gte(sql`min(${analyticsEvents.createdAt})`, start), lt(sql`min(${analyticsEvents.createdAt})`, end)))
      .as("first_visits");
    const sessionDurations = db.select({
      sessionHash: analyticsEvents.sessionHash,
      duration: sql<number>`extract(epoch from max(${analyticsEvents.createdAt}) - min(${analyticsEvents.createdAt}))`.as("duration"),
    }).from(analyticsEvents)
      .where(and(pageViews, isNotNull(analyticsEvents.sessionHash)))
      .groupBy(analyticsEvents.sessionHash)
      .having(sql`count(*) > 1`)
      .as("session_durations");

    const [summary, newVisitorResult, averageDurationResult, sources, daily, countries, regions, cities, devices, browsers, operatingSystems, inAppBrowsers, screenSizes, pages,
      landingEntries, referrers, utmSources, utmMediums, utmCampaigns, searchQueries, linkResults, clickSources, clickDevices, clickCountries, clickDaily] = await Promise.all([
      db.select({
        pageViews: sql<number>`count(*) filter (where ${analyticsEvents.eventType} = 'page_view' and ${realTraffic})`,
        visitors: sql<number>`count(distinct ${analyticsEvents.visitorHash}) filter (where ${analyticsEvents.eventType} = 'page_view' and ${realTraffic})`,
        sessions: sql<number>`count(distinct ${analyticsEvents.sessionHash}) filter (where ${analyticsEvents.eventType} = 'page_view' and ${realTraffic})`,
        clicks: sql<number>`count(*) filter (where ${analyticsEvents.eventType} = 'link_click' and ${realTraffic})`,
        clickers: sql<number>`count(distinct ${analyticsEvents.visitorHash}) filter (where ${analyticsEvents.eventType} = 'link_click' and ${realTraffic})`,
      }).from(analyticsEvents).where(period),
      db.select({ value: count() }).from(firstVisits),
      db.select({ value: sql<number | null>`avg(${sessionDurations.duration})` }).from(sessionDurations),
      db.select({ label: analyticsEvents.source, visitors: countDistinct(analyticsEvents.visitorHash), views: count() })
        .from(analyticsEvents).where(pageViews).groupBy(analyticsEvents.source).orderBy(desc(countDistinct(analyticsEvents.visitorHash)), desc(count())).limit(12),
      db.select({ label: day, visitors: countDistinct(analyticsEvents.visitorHash), views: count() })
        .from(analyticsEvents).where(pageViews).groupBy(sql`1`).orderBy(sql`1`),
      db.select({ label: analyticsEvents.country, visitors: countDistinct(analyticsEvents.visitorHash), views: count() })
        .from(analyticsEvents).where(pageViews).groupBy(analyticsEvents.country).orderBy(desc(countDistinct(analyticsEvents.visitorHash)), desc(count())).limit(15),
      db.select({ label: analyticsEvents.region, visitors: countDistinct(analyticsEvents.visitorHash), views: count() })
        .from(analyticsEvents).where(pageViews).groupBy(analyticsEvents.region).orderBy(desc(countDistinct(analyticsEvents.visitorHash)), desc(count())).limit(12),
      db.select({ label: analyticsEvents.city, visitors: countDistinct(analyticsEvents.visitorHash), views: count() })
        .from(analyticsEvents).where(pageViews).groupBy(analyticsEvents.city).orderBy(desc(countDistinct(analyticsEvents.visitorHash)), desc(count())).limit(12),
      db.select({ label: analyticsEvents.device, visitors: countDistinct(analyticsEvents.visitorHash), views: count() })
        .from(analyticsEvents).where(pageViews).groupBy(analyticsEvents.device).orderBy(desc(countDistinct(analyticsEvents.visitorHash))).limit(6),
      db.select({ label: sql<string>`concat(${analyticsEvents.browser}, case when ${analyticsEvents.browserVersion} is not null then concat(' ', ${analyticsEvents.browserVersion}) else '' end)`, visitors: countDistinct(analyticsEvents.visitorHash), views: count() })
        .from(analyticsEvents).where(pageViews).groupBy(analyticsEvents.browser, analyticsEvents.browserVersion).orderBy(desc(countDistinct(analyticsEvents.visitorHash))).limit(10),
      db.select({ label: analyticsEvents.operatingSystem, visitors: countDistinct(analyticsEvents.visitorHash), views: count() })
        .from(analyticsEvents).where(pageViews).groupBy(analyticsEvents.operatingSystem).orderBy(desc(countDistinct(analyticsEvents.visitorHash))).limit(8),
      db.select({ label: analyticsEvents.inAppBrowser, visitors: countDistinct(analyticsEvents.visitorHash), views: count() })
        .from(analyticsEvents).where(and(pageViews, isNotNull(analyticsEvents.inAppBrowser))).groupBy(analyticsEvents.inAppBrowser).orderBy(desc(countDistinct(analyticsEvents.visitorHash))).limit(8),
      db.select({ label: sql<string>`concat(coalesce(${analyticsEvents.screenWidth}::text, '?'), ' × ', coalesce(${analyticsEvents.screenHeight}::text, '?'))`, visitors: countDistinct(analyticsEvents.visitorHash), views: count() })
        .from(analyticsEvents).where(and(pageViews, isNotNull(analyticsEvents.screenWidth), isNotNull(analyticsEvents.screenHeight)))
        .groupBy(analyticsEvents.screenWidth, analyticsEvents.screenHeight).orderBy(desc(countDistinct(analyticsEvents.visitorHash))).limit(8),
      db.select({ label: analyticsEvents.path, views: count(), visitors: countDistinct(analyticsEvents.visitorHash) })
        .from(analyticsEvents).where(pageViews).groupBy(analyticsEvents.path).orderBy(desc(count())).limit(12),
      db.selectDistinctOn([analyticsEvents.sessionHash], { sessionHash: analyticsEvents.sessionHash, visitorHash: analyticsEvents.visitorHash, path: analyticsEvents.path })
        .from(analyticsEvents).where(and(pageViews, isNotNull(analyticsEvents.sessionHash)))
        .orderBy(analyticsEvents.sessionHash, asc(analyticsEvents.createdAt)),
      db.select({ label: analyticsEvents.referrerDomain, visitors: countDistinct(analyticsEvents.visitorHash), views: count() })
        .from(analyticsEvents).where(and(pageViews, isNotNull(analyticsEvents.referrerDomain)))
        .groupBy(analyticsEvents.referrerDomain).orderBy(desc(countDistinct(analyticsEvents.visitorHash)), desc(count())).limit(12),
      db.select({ label: analyticsEvents.utmSource, visitors: countDistinct(analyticsEvents.visitorHash), views: count() })
        .from(analyticsEvents).where(and(pageViews, isNotNull(analyticsEvents.utmSource)))
        .groupBy(analyticsEvents.utmSource).orderBy(desc(countDistinct(analyticsEvents.visitorHash)), desc(count())).limit(10),
      db.select({ label: analyticsEvents.utmMedium, visitors: countDistinct(analyticsEvents.visitorHash), views: count() })
        .from(analyticsEvents).where(and(pageViews, isNotNull(analyticsEvents.utmMedium)))
        .groupBy(analyticsEvents.utmMedium).orderBy(desc(countDistinct(analyticsEvents.visitorHash)), desc(count())).limit(10),
      db.select({ label: analyticsEvents.utmCampaign, visitors: countDistinct(analyticsEvents.visitorHash), views: count() })
        .from(analyticsEvents).where(and(pageViews, isNotNull(analyticsEvents.utmCampaign)))
        .groupBy(analyticsEvents.utmCampaign).orderBy(desc(countDistinct(analyticsEvents.visitorHash)), desc(count())).limit(10),
      db.select({ label: analyticsEvents.searchQuery, visitors: countDistinct(analyticsEvents.visitorHash), views: count() })
        .from(analyticsEvents).where(and(pageViews, eq(analyticsEvents.source, "Google organic search"), isNotNull(analyticsEvents.searchQuery)))
        .groupBy(analyticsEvents.searchQuery).orderBy(desc(countDistinct(analyticsEvents.visitorHash)), desc(count())).limit(20),
      db.select({
        id: trackedLinks.id, name: trackedLinks.name, slug: trackedLinks.slug, source: trackedLinks.source, destination: trackedLinks.destination,
        clicks: sql<number>`count(*) filter (where ${analyticsEvents.eventType} = 'link_click')`,
        uniqueClickers: sql<number>`count(distinct ${analyticsEvents.visitorHash}) filter (where ${analyticsEvents.eventType} = 'link_click')`,
        pageViews: sql<number>`count(*) filter (where ${analyticsEvents.eventType} = 'page_view')`,
        visitors: sql<number>`count(distinct ${analyticsEvents.visitorHash}) filter (where ${analyticsEvents.eventType} = 'page_view')`,
      }).from(trackedLinks).leftJoin(analyticsEvents, and(eq(analyticsEvents.trackedLinkId, trackedLinks.id), period, realTraffic))
        .groupBy(trackedLinks.id).orderBy(desc(sql`count(*) filter (where ${analyticsEvents.eventType} = 'link_click')`)),
      db.select({ label: analyticsEvents.source, clicks: count(), clickers: countDistinct(analyticsEvents.visitorHash) })
        .from(analyticsEvents).where(clicks).groupBy(analyticsEvents.source).orderBy(desc(count())),
      db.select({ label: analyticsEvents.device, clicks: count(), clickers: countDistinct(analyticsEvents.visitorHash) })
        .from(analyticsEvents).where(clicks).groupBy(analyticsEvents.device).orderBy(desc(count())),
      db.select({ label: analyticsEvents.country, clicks: count(), clickers: countDistinct(analyticsEvents.visitorHash) })
        .from(analyticsEvents).where(clicks).groupBy(analyticsEvents.country).orderBy(desc(count())).limit(10),
      db.select({ label: day, clicks: count() }).from(analyticsEvents).where(clicks).groupBy(sql`1`).orderBy(sql`1`),
    ]);
    const landingMap = new Map<string, { sessions: number; visitors: Set<string> }>();
    for (const row of landingEntries) {
      const current = landingMap.get(row.path) || { sessions: 0, visitors: new Set<string>() };
      current.sessions += 1;
      if (row.visitorHash) current.visitors.add(row.visitorHash);
      landingMap.set(row.path, current);
    }
    const landings = [...landingMap.entries()].map(([label, value]) => ({ label, sessions: value.sessions, visitors: value.visitors.size }))
      .sort((a, b) => b.sessions - a.sessions).slice(0, 12);
    const visitors = Number(summary[0]?.visitors || 0);
    const newVisitors = Number(newVisitorResult[0]?.value || 0);
    const averageDuration = averageDurationResult[0]?.value;
    return NextResponse.json({
      range: { from: startDate, to: endDate, timezone },
      metrics: {
        totalVisitors: visitors,
        uniqueVisitors: visitors,
        newVisitors,
        returningVisitors: Math.max(0, visitors - newVisitors),
        pageViews: Number(summary[0]?.pageViews || 0),
        sessions: Number(summary[0]?.sessions || 0),
        averageSessionSeconds: averageDuration == null ? null : Number(averageDuration),
        linkClicks: Number(summary[0]?.clicks || 0),
        uniqueClickers: Number(summary[0]?.clickers || 0),
      },
      sources: sources.map((row) => ({ ...row, visitors: Number(row.visitors), views: Number(row.views) })),
      daily: daily.map((row) => ({ ...row, visitors: Number(row.visitors), views: Number(row.views) })),
      countries: countries.map((row) => ({ ...row, visitors: Number(row.visitors), views: Number(row.views) })),
      regions: regions.map((row) => ({ ...row, visitors: Number(row.visitors), views: Number(row.views) })),
      cities: cities.map((row) => ({ ...row, visitors: Number(row.visitors), views: Number(row.views) })),
      devices: devices.map((row) => ({ ...row, visitors: Number(row.visitors), views: Number(row.views) })),
      browsers: browsers.map((row) => ({ ...row, visitors: Number(row.visitors), views: Number(row.views) })),
      operatingSystems: operatingSystems.map((row) => ({ ...row, visitors: Number(row.visitors), views: Number(row.views) })),
      inAppBrowsers: inAppBrowsers.map((row) => ({ ...row, visitors: Number(row.visitors), views: Number(row.views) })),
      screenSizes: screenSizes.map((row) => ({ ...row, visitors: Number(row.visitors), views: Number(row.views) })),
      pages: pages.map((row) => ({ ...row, visitors: Number(row.visitors), views: Number(row.views) })),
      landingPages: landings,
      referrers: referrers.map((row) => ({ ...row, visitors: Number(row.visitors), views: Number(row.views) })),
      utmSources: utmSources.map((row) => ({ ...row, visitors: Number(row.visitors), views: Number(row.views) })),
      utmMediums: utmMediums.map((row) => ({ ...row, visitors: Number(row.visitors), views: Number(row.views) })),
      utmCampaigns: utmCampaigns.map((row) => ({ ...row, visitors: Number(row.visitors), views: Number(row.views) })),
      searchQueries: searchQueries.map((row) => ({ ...row, visitors: Number(row.visitors), views: Number(row.views), branded: /\bkoral collective\b/i.test(row.label || "") })),
      links: linkResults.map((row) => ({ ...row, clicks: Number(row.clicks), uniqueClickers: Number(row.uniqueClickers), pageViews: Number(row.pageViews), visitors: Number(row.visitors) })),
      clickSources: clickSources.map((row) => ({ ...row, clicks: Number(row.clicks), clickers: Number(row.clickers) })),
      clickDevices: clickDevices.map((row) => ({ ...row, clicks: Number(row.clicks), clickers: Number(row.clickers) })),
      clickCountries: clickCountries.map((row) => ({ ...row, clicks: Number(row.clicks), clickers: Number(row.clickers) })),
      clickDaily: clickDaily.map((row) => ({ ...row, clicks: Number(row.clicks) })),
      searchQueriesAvailable: searchQueries.length > 0,
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Admin analytics query failed:", error);
    return NextResponse.json({ error: "Could not load analytics. Apply pending database migrations first." }, { status: 500 });
  }
}
