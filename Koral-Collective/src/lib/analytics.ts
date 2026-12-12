import { createHash, randomUUID } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";

export const VISITOR_COOKIE = "koral_analytics_visitor";
export const SESSION_COOKIE = "koral_analytics_session";
export const LINK_COOKIE = "koral_analytics_link";
const VISITOR_MAX_AGE = 60 * 60 * 24 * 365;
const SESSION_MAX_AGE = 60 * 30;

function clean(value: string | null | undefined, max = 120) {
  const valueTrimmed = value?.trim();
  return valueTrimmed ? valueTrimmed.slice(0, max) : null;
}

function normalizedHost(value: string | null | undefined) {
  if (!value) return null;
  try {
    const hostname = new URL(value).hostname.toLowerCase().replace(/^www\./, "");
    return hostname.slice(0, 253) || null;
  } catch { return null; }
}

function classifySource(referrerDomain: string | null, inAppBrowser: string | null, utmSource: string | null, paid: boolean, campaignSource: string | null) {
  if (inAppBrowser === "Instagram") return "Instagram in-app browser";
  if (referrerDomain && /(whatsapp\.com|wa\.me)$/.test(referrerDomain)) return "WhatsApp referrals";
  if (referrerDomain && /(^|\.)google\.[a-z.]+$/.test(referrerDomain)) return paid ? "Unknown / unclassified" : "Google organic search";
  if (referrerDomain && /(bing\.com|duckduckgo\.com|search\.yahoo\.|yandex\.|baidu\.com)$/.test(referrerDomain)) return "Other search engines";
  if (referrerDomain && /(instagram\.com|facebook\.com|fb\.com|t\.co|x\.com|twitter\.com|linkedin\.com|tiktok\.com|pinterest\.)$/.test(referrerDomain)) return "Other social media";
  if (referrerDomain && !/(localhost|127\.0\.0\.1|\.local)$/.test(referrerDomain)) return "External websites";
  if (utmSource || campaignSource) return "Unknown / unclassified";
  return "Direct traffic";
}

function detectInApp(userAgent: string) {
  if (/Instagram/i.test(userAgent)) return "Instagram";
  if (/WhatsApp/i.test(userAgent)) return "WhatsApp";
  if (/FBAN|FBAV|FB_IAB/i.test(userAgent)) return "Facebook";
  if (/TikTok/i.test(userAgent)) return "TikTok";
  if (/LinkedInApp/i.test(userAgent)) return "LinkedIn";
  return null;
}

function detectDevice(userAgent: string) {
  if (/bot|crawler|spider|preview|facebookexternalhit|WhatsApp.*(?:bot|preview)/i.test(userAgent)) return "Bot / preview";
  if (/ipad|tablet|playbook|silk/i.test(userAgent)) return "Tablet";
  if (/mobile|android|iphone|ipod/i.test(userAgent)) return "Mobile";
  return userAgent ? "Desktop" : "Unknown";
}

export function isAutomatedUserAgent(userAgent: string) {
  return /bot|crawler|spider|preview|facebookexternalhit|WhatsApp.*(?:bot|preview)/i.test(userAgent);
}

function detectOperatingSystem(userAgent: string) {
  if (/Windows NT/i.test(userAgent)) return "Windows";
  if (/iPhone|iPad|iPod/i.test(userAgent)) return "iOS";
  if (/Android/i.test(userAgent)) return "Android";
  if (/Mac OS X/i.test(userAgent)) return "macOS";
  if (/Linux/i.test(userAgent)) return "Linux";
  return "Unknown";
}

function detectBrowser(userAgent: string) {
  const options: Array<[RegExp, string]> = [
    [/Instagram[\s/]+([\d.]+)/i, "Instagram"],
    [/WhatsApp[\s/]+([\d.]+)/i, "WhatsApp"],
    [/Edg(?:e|A|iOS)?\/([\d.]+)/i, "Edge"],
    [/CriOS\/([\d.]+)/i, "Chrome (iOS)"],
    [/Chrome\/([\d.]+)/i, "Chrome"],
    [/FxiOS\/([\d.]+)/i, "Firefox (iOS)"],
    [/Firefox\/([\d.]+)/i, "Firefox"],
    [/Version\/([\d.]+).*Safari/i, "Safari"],
  ];
  for (const [pattern, name] of options) {
    const match = userAgent.match(pattern);
    if (match) return { browser: name, version: match[1]?.slice(0, 24) || null };
  }
  return { browser: "Unknown", version: null };
}

export function analyticsAttribution(request: NextRequest, referrerValue?: string, userAgentValue?: string, campaignSource?: string | null) {
  const params = request.nextUrl.searchParams;
  const referrer = referrerValue !== undefined ? referrerValue : request.headers.get("referer") || "";
  const rawReferrerDomain = normalizedHost(referrer);
  const currentHost = request.nextUrl.hostname.toLowerCase().replace(/^www\./, "");
  const referrerDomain = rawReferrerDomain === currentHost ? null : rawReferrerDomain;
  const userAgent = (userAgentValue || request.headers.get("user-agent") || "").slice(0, 1000);
  const inAppBrowser = detectInApp(userAgent);
  const utmSource = clean(params.get("utm_source"), 100);
  const utmMedium = clean(params.get("utm_medium"), 100);
  const utmCampaign = clean(params.get("utm_campaign"), 150);
  let searchQuery: string | null = null;
  if (referrerDomain && /(^|\.)google\.[a-z.]+$/.test(referrerDomain)) {
    try { searchQuery = clean(new URL(referrer).searchParams.get("q"), 250); } catch { /* Referrer can be reduced to a domain by the browser. */ }
  } else if (referrerDomain && /(bing\.com|search\.yahoo\.|duckduckgo\.com)$/.test(referrerDomain)) {
    try {
      const parsed = new URL(referrer);
      searchQuery = clean(parsed.searchParams.get("q") || parsed.searchParams.get("p"), 250);
    } catch { /* Search terms are often omitted by the referring browser. */ }
  }
  const paid = Boolean(params.has("gclid") || params.has("gbraid") || params.has("wbraid") || /^(cpc|ppc|paid)$/i.test(utmMedium || ""));
  const country = clean(request.headers.get("x-vercel-ip-country") || request.headers.get("cf-ipcountry"), 80) || "Unknown";
  const region = clean(request.headers.get("x-vercel-ip-country-region") || request.headers.get("cf-region"), 120) || country;
  const city = clean(request.headers.get("x-vercel-ip-city"), 120) || "Unknown";
  const { browser, version } = detectBrowser(userAgent);
  return {
    source: classifySource(referrerDomain, inAppBrowser, utmSource, paid, campaignSource || null),
    referrerDomain,
    utmSource,
    utmMedium,
    utmCampaign,
    searchQuery,
    inAppBrowser,
    operatingSystem: detectOperatingSystem(userAgent),
    browser,
    browserVersion: version,
    device: detectDevice(userAgent),
    country,
    region,
    city,
  };
}

export function shouldTrackRequest(request: NextRequest) {
  if (process.env.NODE_ENV !== "production") return false;
  const hostname = request.nextUrl.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  return !(/^(localhost|localhost\.localdomain|127\.0\.0\.1|::1|0\.0\.0\.0|host\.docker\.internal)$/.test(hostname)
    || hostname.endsWith(".localhost") || hostname.endsWith(".local") || hostname.endsWith(".test"));
}

export function eventIdentity(request: NextRequest) {
  const visitorCookie = request.cookies.get(VISITOR_COOKIE)?.value;
  const sessionCookie = request.cookies.get(SESSION_COOKIE)?.value;
  const validToken = (value: string | undefined): value is string => Boolean(value && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value));
  const visitorToken = validToken(visitorCookie) ? visitorCookie : randomUUID();
  const sessionToken = validToken(sessionCookie) ? sessionCookie : randomUUID();
  return {
    visitorHash: createHash("sha256").update(visitorToken).digest("hex"),
    sessionHash: createHash("sha256").update(sessionToken).digest("hex"),
    isNewVisitor: !validToken(visitorCookie),
    isNewSession: !validToken(sessionCookie),
    visitorToken,
    sessionToken,
  };
}

export function setAnalyticsCookies(response: NextResponse, identity: ReturnType<typeof eventIdentity>, trackedLinkId?: string) {
  const secure = process.env.NODE_ENV === "production";
  if (identity.isNewVisitor) response.cookies.set(VISITOR_COOKIE, identity.visitorToken, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: VISITOR_MAX_AGE });
  response.cookies.set(SESSION_COOKIE, identity.sessionToken, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: SESSION_MAX_AGE });
  if (trackedLinkId) response.cookies.set(LINK_COOKIE, trackedLinkId, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: SESSION_MAX_AGE });
}

export function validScreenDimension(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 10000 ? value : null;
}
