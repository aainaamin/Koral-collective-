"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";

type MetricRow = { label: string; visitors: number; views?: number; clicks?: number; clickers?: number };
type DailyRow = { label: string; visitors: number; views: number };
type LinkRow = { id: string; name: string; slug: string; source: string; destination: string; clicks: number; uniqueClickers: number; pageViews: number; visitors: number };
type Report = {
  range: { from: string; to: string; timezone: string };
  metrics: { uniqueVisitors: number; newVisitors: number; returningVisitors: number; pageViews: number; sessions: number; averageSessionSeconds: number | null; linkClicks: number; uniqueClickers: number };
  sources: MetricRow[]; daily: DailyRow[]; countries: MetricRow[]; regions: MetricRow[]; cities: MetricRow[];
  devices: MetricRow[]; browsers: MetricRow[]; operatingSystems: MetricRow[]; pages: MetricRow[];
  inAppBrowsers: MetricRow[]; screenSizes: MetricRow[];
  landingPages: Array<{ label: string; sessions: number; visitors: number }>;
  referrers: MetricRow[]; utmSources: MetricRow[]; utmMediums: MetricRow[]; utmCampaigns: MetricRow[];
  searchQueries: Array<MetricRow & { branded: boolean }>; searchQueriesAvailable: boolean;
  links: LinkRow[]; clickSources: MetricRow[]; clickDevices: MetricRow[]; clickCountries: MetricRow[]; clickDaily: Array<{ label: string; clicks: number }>;
};

type Preset = "today" | "7d" | "30d" | "90d" | "custom";
const panelClass = "rounded-lg border border-[#e5e7e1] bg-white p-4 sm:p-5";
const controlClass = "rounded-md border border-[#dfe2da] bg-white px-3 py-2 text-sm text-[#30362e] outline-none focus-visible:ring-2 focus-visible:ring-[#67785f]";
const buttonClass = "rounded-md border border-[#dfe2da] px-3 py-2 text-xs font-semibold text-[#4a5148] transition-colors hover:bg-[#f4f5f1] disabled:opacity-50";

const timezoneChoices = ["UTC", "Asia/Kolkata", "Asia/Dubai", "Asia/Singapore", "Asia/Tokyo", "Asia/Bangkok", "Europe/London", "Europe/Paris", "Europe/Berlin", "America/New_York", "America/Chicago", "America/Los_Angeles", "America/Toronto", "Australia/Sydney", "Pacific/Auckland"];

function dateInZone(timezone: string, date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value || "00";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function shiftDate(value: string, amount: number) {
  const date = new Date(`${value}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

function rangeFor(preset: Preset, timezone: string) {
  const today = dateInZone(timezone);
  const days = preset === "today" ? 0 : preset === "7d" ? 6 : preset === "90d" ? 89 : 29;
  return { from: shiftDate(today, -days), to: today };
}

function formatNumber(value: number) { return value.toLocaleString(); }

function formatDuration(seconds: number | null) {
  if (seconds == null || !Number.isFinite(seconds)) return "—";
  const rounded = Math.round(seconds);
  if (rounded < 60) return `${rounded}s`;
  return `${Math.floor(rounded / 60)}m ${rounded % 60}s`;
}

function formatRange(from: string, to: string, timezone: string) {
  const formatter = new Intl.DateTimeFormat("en", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" });
  const start = formatter.format(new Date(`${from}T00:00:00Z`));
  const end = formatter.format(new Date(`${to}T00:00:00Z`));
  return `${start}${from === to ? "" : ` – ${end}`} · ${timezone}`;
}

function MetricCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return <article className="rounded-lg border border-[#e5e7e1] bg-white px-4 py-4 sm:px-5"><p className="text-xs font-medium text-[#737a70]">{label}</p><p className="mt-2 text-2xl font-semibold tracking-tight text-[#252a23]">{value}</p>{hint ? <p className="mt-1 text-[11px] leading-4 text-[#858a82]">{hint}</p> : null}</article>;
}

function Breakdown({ title, rows, total, valueKey = "visitors", empty = "No data for this period.", note }: {
  title: string; rows: MetricRow[]; total: number; valueKey?: "visitors" | "views" | "clicks"; empty?: string; note?: string;
}) {
  const max = Math.max(1, ...rows.map((row) => row[valueKey] || 0));
  return <section className={panelClass}>
    <div className="flex items-start justify-between gap-3"><h2 className="text-sm font-semibold text-[#30362e]">{title}</h2>{note ? <span title={note} className="cursor-help text-xs text-[#92978e]" aria-label={note}>ⓘ</span> : null}</div>
    {rows.length ? <ul className="mt-4 space-y-3">{rows.map((row) => {
      const value = row[valueKey] || 0;
      const percentage = total > 0 ? Math.round(value / total * 100) : 0;
      return <li key={row.label || "Unknown"}>
        <div className="flex items-center justify-between gap-3 text-xs"><span className="min-w-0 truncate text-[#454b43]" title={row.label || "Unknown"}>{row.label || "Unknown"}</span><span className="shrink-0 tabular-nums text-[#6d7469]">{formatNumber(value)} <span className="text-[#a0a49c]">· {percentage}%</span></span></div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#f0f1ed]"><div className="h-full rounded-full bg-[#68785f]" style={{ width: `${Math.max(value ? 2 : 0, value / max * 100)}%` }} /></div>
      </li>;
    })}</ul> : <p className="mt-5 rounded-md bg-[#f8f9f6] px-3 py-4 text-xs text-[#858a82]">{empty}</p>}
    {rows.length ? <p className="mt-3 text-[10px] text-[#9a9e96]">Counts · share of {valueKey === "visitors" ? "identified visitors" : valueKey === "clicks" ? "link clicks" : "page views"}</p> : null}
  </section>;
}

function Trend({ rows, valueKey, title, valueLabel, timezone }: { rows: Array<{ label: string; views?: number; clicks?: number; visitors?: number }>; valueKey: "views" | "clicks"; title: string; valueLabel: string; timezone: string }) {
  const max = Math.max(1, ...rows.map((row) => row[valueKey] || 0));
  const number = new Intl.NumberFormat();
  return <section className={`${panelClass} min-w-0`}>
    <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-sm font-semibold text-[#30362e]">{title}</h2><span className="text-[10px] text-[#838980]">{timezone}</span></div>
    {rows.some((row) => (row[valueKey] || 0) > 0) ? <div className="mt-5 flex h-36 items-end gap-1.5 sm:gap-2" role="img" aria-label={`${title}, ${rows.length} dates`}>
      {rows.map((row) => {
        const value = row[valueKey] || 0;
        const height = value ? Math.max(5, value / max * 100) : 1;
        const date = new Intl.DateTimeFormat("en", { timeZone: "UTC", month: "short", day: "numeric" }).format(new Date(`${row.label}T00:00:00Z`));
        return <div key={row.label} className="group relative flex h-full min-w-0 flex-1 flex-col justify-end" title={`${date}: ${number.format(value)} ${valueLabel}`}>
          <div className="absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded bg-[#2d352c] px-2 py-1 text-[10px] text-white group-hover:block group-focus-within:block">{date}: {number.format(value)} {valueLabel}</div>
          <div className="w-full rounded-t-sm bg-[#829078] transition-colors group-hover:bg-[#52634a]" style={{ height: `${height}%` }} />
        </div>;
      })}
    </div> : <p className="mt-5 rounded-md bg-[#f8f9f6] px-3 py-10 text-center text-xs text-[#858a82]">No traffic recorded for this period.</p>}
    {rows.length ? <div className="mt-2 flex justify-between text-[10px] text-[#858a82]"><span>{rows[0].label}</span><span>{rows.at(-1)?.label}</span></div> : null}
  </section>;
}

function Table({ title, columns, rows, empty }: { title: string; columns: string[]; rows: Array<Array<string | number>>; empty: string }) {
  return <section className={`${panelClass} min-w-0`}><h2 className="text-sm font-semibold text-[#30362e]">{title}</h2>
    {rows.length ? <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[20rem] text-left text-xs"><thead><tr className="border-b border-[#eceee9] text-[10px] uppercase tracking-wide text-[#8a9086]">{columns.map((column) => <th key={column} className="pb-2 pr-3 font-medium">{column}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={`${String(row[0])}-${index}`} className="border-b border-[#f0f1ed] last:border-0"><td className="max-w-[17rem] truncate py-2.5 pr-3 text-[#434940]" title={String(row[0])}>{row[0]}</td>{row.slice(1).map((cell, cellIndex) => <td key={cellIndex} className="whitespace-nowrap py-2.5 pr-3 tabular-nums text-[#62695f]">{cell}</td>)}</tr>)}</tbody></table></div> : <p className="mt-5 rounded-md bg-[#f8f9f6] px-3 py-4 text-xs text-[#858a82]">{empty}</p>}
  </section>;
}

export function AnalyticsDashboard() {
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [preset, setPreset] = useState<Preset>("30d");
  const [timezone, setTimezone] = useState("UTC");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [name, setName] = useState("");
  const [source, setSource] = useState("Instagram");
  const [destination, setDestination] = useState("");
  const [copied, setCopied] = useState("");

  useEffect(() => {
    const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    setTimezone(localZone);
    const dates = rangeFor("30d", localZone);
    setFrom(dates.from); setTo(dates.to);
  }, []);

  const loadReport = useCallback(async () => {
    if (!from || !to) return;
    setLoading(true); setError("");
    try {
      const params = new URLSearchParams({ from, to, timezone });
      const response = await fetch(`/api/admin/analytics?${params}`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load analytics.");
      setReport(result); setLastUpdated(new Date());
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load analytics."); }
    finally { setLoading(false); }
  }, [from, to, timezone]);

  useEffect(() => { void loadReport(); }, [loadReport]);

  function selectPreset(next: Preset) {
    setPreset(next);
    if (next !== "custom") {
      const dates = rangeFor(next, timezone);
      setFrom(dates.from); setTo(dates.to);
    }
  }

  function selectTimezone(next: string) {
    setTimezone(next);
    if (preset !== "custom") {
      const dates = rangeFor(preset, next);
      setFrom(dates.from); setTo(dates.to);
    }
  }

  async function createLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/links", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, source, destination }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not create the tracked link.");
      setName(""); setDestination(""); setNotice("Tracked link created.");
      await loadReport();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not create the tracked link."); }
    finally { setSaving(false); }
  }

  async function copyLink(slug: string) {
    const url = `${window.location.origin}/r/${slug}`;
    try { await navigator.clipboard.writeText(url); setCopied(slug); window.setTimeout(() => setCopied(""), 1800); }
    catch { setError(`Copy failed. Select this URL: ${url}`); }
  }

  const dailyRows = useMemo(() => {
    if (!from || !to || !report) return [];
    const byDate = new Map(report.daily.map((row) => [row.label, row]));
    const rows: DailyRow[] = [];
    const end = new Date(`${to}T00:00:00Z`);
    for (let day = new Date(`${from}T00:00:00Z`); day <= end; day.setUTCDate(day.getUTCDate() + 1)) {
      const key = day.toISOString().slice(0, 10);
      rows.push(byDate.get(key) || { label: key, visitors: 0, views: 0 });
    }
    return rows;
  }, [from, to, report]);

  const clickDailyRows = useMemo(() => {
    const byDate = new Map((report?.clickDaily || []).map((row) => [row.label, row]));
    return dailyRows.map((row) => ({ label: row.label, clicks: byDate.get(row.label)?.clicks || 0 }));
  }, [dailyRows, report]);

  const metrics = report?.metrics;
  const updatedLabel = lastUpdated ? new Intl.DateTimeFormat("en", { timeZone: timezone, dateStyle: "medium", timeStyle: "short" }).format(lastUpdated) : "—";
  const selectableZones = timezoneChoices.includes(timezone) ? timezoneChoices : [timezone, ...timezoneChoices];

  return <div className="mx-auto w-full max-w-[1500px] px-4 py-6 sm:px-6 lg:px-8">
    <header className="mb-6 flex flex-col justify-between gap-4 border-b border-[#e1e3dc] pb-5 xl:flex-row xl:items-end">
      <div><p className="text-xs font-medium text-[#798073]">Workspace / Analytics</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#283027]">Website analytics</h1><p className="mt-1 text-sm text-[#737a70]">Traffic, acquisition, and campaign link performance.</p></div>
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1 text-[10px] font-medium text-[#747b71]"><span>Date range</span><select className={controlClass} value={preset} onChange={(event) => selectPreset(event.target.value as Preset)}><option value="today">Today</option><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="90d">Last 90 days</option><option value="custom">Custom range</option></select></label>
        {preset === "custom" ? <><label className="grid gap-1 text-[10px] font-medium text-[#747b71]"><span>From</span><input className={controlClass} type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} /></label><label className="grid gap-1 text-[10px] font-medium text-[#747b71]"><span>To</span><input className={controlClass} type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} /></label></> : null}
        <label className="grid gap-1 text-[10px] font-medium text-[#747b71]"><span>Reporting timezone</span><select className={controlClass} value={timezone} onChange={(event) => selectTimezone(event.target.value)}>{selectableZones.map((zone) => <option value={zone} key={zone}>{zone}{zone === Intl.DateTimeFormat().resolvedOptions().timeZone ? " (local)" : ""}</option>)}</select></label>
        <button type="button" disabled={loading} onClick={() => void loadReport()} className={buttonClass}>{loading ? "Updating…" : "Refresh"}</button>
      </div>
    </header>

    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#7d8379]"><p>{from && to ? formatRange(from, to, timezone) : "Preparing report…"}</p><p>Last updated {updatedLabel}</p></div>
    {error ? <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"><span>{error}</span><button type="button" onClick={() => void loadReport()} className="font-semibold underline">Retry</button></div> : null}
    {notice ? <p role="status" className="mb-4 text-sm text-[#52634a]">{notice}</p> : null}
    {loading && !report ? <div role="status" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{Array.from({ length: 5 }, (_, index) => <div key={index} className="h-24 animate-pulse rounded-lg bg-white" />)}</div> : null}

    {report && metrics ? <>
      <section aria-label="Overview metrics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <MetricCard label="Unique visitors" value={formatNumber(metrics.uniqueVisitors)} hint="First-party random ID · cookie based" />
        <MetricCard label="New visitors" value={formatNumber(metrics.newVisitors)} hint="First observed page view" />
        <MetricCard label="Returning visitors" value={formatNumber(metrics.returningVisitors)} hint="Seen before this reporting period" />
        <MetricCard label="Page views" value={formatNumber(metrics.pageViews)} />
        <MetricCard label="Sessions" value={formatNumber(metrics.sessions)} hint={`Avg. ${formatDuration(metrics.averageSessionSeconds)} · multi-page sessions only`} />
      </section>

      <section className="mt-6 grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(19rem,1fr)]">
        <Trend rows={dailyRows} valueKey="views" title="Traffic over time" valueLabel="page views" timezone={timezone} />
        <Breakdown title="Traffic source" rows={report.sources} total={metrics.uniqueVisitors} note="Visitor counts can overlap when someone returns through more than one source." />
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-3">
        <Breakdown title="Visitors by country" rows={report.countries} total={metrics.uniqueVisitors} empty="Country is unavailable until traffic arrives from a host with geo headers." />
        <Breakdown title="Device category" rows={report.devices} total={metrics.uniqueVisitors} />
        <Breakdown title="Browser" rows={report.browsers} total={metrics.uniqueVisitors} note="Browser detection is based on the browser user-agent and may be incomplete." />
      </section>
      <section className="mt-4 grid gap-4 lg:grid-cols-3">
        <Breakdown title="Regions / states" rows={report.regions.filter((row) => row.label !== "Unknown")} total={metrics.uniqueVisitors} empty="Region headers were not provided by the host." />
        <Breakdown title="Cities" rows={report.cities.filter((row) => row.label !== "Unknown")} total={metrics.uniqueVisitors} empty="City-level location was unavailable." />
        <Breakdown title="Operating system" rows={report.operatingSystems} total={metrics.uniqueVisitors} />
      </section>
      <section className="mt-4 grid gap-4 lg:grid-cols-2">
        <Breakdown title="In-app browsers" rows={report.inAppBrowsers} total={metrics.uniqueVisitors} empty="No in-app browser was identifiable from the browser user-agent." note="This describes the browser where the site opened. It does not prove where a link was shared." />
        <Breakdown title="Screen dimensions" rows={report.screenSizes} total={metrics.uniqueVisitors} empty="No screen dimensions were recorded." />
      </section>

      <section className="mt-4 grid gap-4 xl:grid-cols-2">
        <Table title="Most visited pages" columns={["Page", "Views", "Visitors"]} rows={report.pages.map((row) => [row.label, formatNumber(row.views || 0), formatNumber(row.visitors)])} empty="No page views recorded for this period." />
        <Table title="Landing pages" columns={["First page in session", "Sessions", "Visitors"]} rows={report.landingPages.map((row) => [row.label, formatNumber(row.sessions), formatNumber(row.visitors)])} empty="No session landing pages available yet." />
      </section>

      <section className="mt-4 grid gap-4 xl:grid-cols-2">
        <Table title="Referrer domains" columns={["Domain", "Visitors", "Views"]} rows={report.referrers.map((row) => [row.label, formatNumber(row.visitors), formatNumber(row.views || 0)])} empty="No external referrers were provided. Direct visits are reported separately." />
        <div className={panelClass}>
          <h2 className="text-sm font-semibold text-[#30362e]">Google search queries</h2>
          <p className="mt-1 text-[11px] leading-5 text-[#858a82]">Only queries present in the browser referrer are shown. Google often removes search terms, so organic visits do not imply a branded search.</p>
          {report.searchQueries.length ? <ul className="mt-3 divide-y divide-[#eff0ec]">{report.searchQueries.map((row) => <li key={row.label} className="flex items-center justify-between gap-3 py-2 text-xs"><span className="truncate text-[#454b43]">{row.label}</span><span className="shrink-0 text-[#737a70]">{row.branded ? "Branded" : "Non-branded / other"} · {formatNumber(row.visitors)}</span></li>)}</ul> : <p className="mt-3 rounded-md bg-[#f8f9f6] px-3 py-4 text-xs text-[#858a82]">No search queries were available in this period. Search Console can provide aggregate query insights if connected later.</p>}
        </div>
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-3">
        <Breakdown title="UTM source" rows={report.utmSources} total={metrics.uniqueVisitors} empty="No UTM source tags received." />
        <Breakdown title="UTM medium" rows={report.utmMediums} total={metrics.uniqueVisitors} empty="No UTM medium tags received." />
        <Breakdown title="UTM campaign" rows={report.utmCampaigns} total={metrics.uniqueVisitors} empty="No UTM campaign tags received." />
      </section>

      <section className="mt-8 rounded-lg border border-[#e5e7e1] bg-white p-4 sm:p-5" aria-labelledby="campaign-links-heading">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7d8479]">Campaigns</p><h2 id="campaign-links-heading" className="mt-1 text-lg font-semibold text-[#30362e]">Tracked links</h2><p className="mt-1 text-xs text-[#7a8177]">Short links capture one click before redirecting to the saved destination.</p></div><div className="text-right"><p className="text-[10px] text-[#7d8479]">Link clicks</p><p className="text-xl font-semibold tabular-nums text-[#30362e]">{formatNumber(metrics.linkClicks)}</p></div></div>
        <form onSubmit={createLink} className="mt-4 grid gap-3 border-t border-[#eff0ec] pt-4 md:grid-cols-4">
          <label className="grid gap-1 text-[11px] font-medium text-[#6f766c]"><span>Link name</span><input className={controlClass} required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} placeholder="Instagram bio · December" /></label>
          <label className="grid gap-1 text-[11px] font-medium text-[#6f766c]"><span>Shared on</span><select className={controlClass} value={source} onChange={(event) => setSource(event.target.value)}><option>Instagram</option><option>WhatsApp</option><option>Facebook</option><option>Email</option><option>Newsletter</option><option>Google</option><option>Other</option></select></label>
          <label className="grid gap-1 text-[11px] font-medium text-[#6f766c] md:col-span-2"><span>Destination URL or site path</span><input className={controlClass} required maxLength={1000} value={destination} onChange={(event) => setDestination(event.target.value)} placeholder="/schedule or https://example.com" /></label>
          <div className="md:col-span-4"><button disabled={saving} className="rounded-md bg-[#52634a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#45543e] disabled:opacity-60">{saving ? "Creating…" : "Create tracked link"}</button></div>
        </form>
        {report.links.length ? <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[60rem] text-left text-xs"><thead><tr className="border-y border-[#eceee9] text-[10px] uppercase tracking-wide text-[#858b81]"><th className="py-2.5 pr-3 font-medium">Name / destination</th><th className="py-2.5 pr-3 font-medium">Shared on</th><th className="py-2.5 pr-3 font-medium">Clicks</th><th className="py-2.5 pr-3 font-medium">Unique clickers</th><th className="py-2.5 pr-3 font-medium">Page views</th><th className="py-2.5 pr-3 font-medium">Visitors</th><th className="py-2.5 pr-3 font-medium">Short link</th><th className="py-2.5 font-medium">Action</th></tr></thead><tbody>{report.links.map((link) => <tr key={link.id} className="border-b border-[#f0f1ed] last:border-0"><td className="max-w-[20rem] py-3 pr-3"><span className="block font-medium text-[#3f463d]">{link.name}</span><span className="mt-0.5 block truncate text-[10px] text-[#8a9086]" title={link.destination}>{link.destination}</span></td><td className="py-3 pr-3 text-[#62695f]">{link.source}</td><td className="py-3 pr-3 tabular-nums text-[#434940]">{formatNumber(link.clicks)}</td><td className="py-3 pr-3 tabular-nums text-[#62695f]">{formatNumber(link.uniqueClickers)}</td><td className="py-3 pr-3 tabular-nums text-[#62695f]">{formatNumber(link.pageViews)}</td><td className="py-3 pr-3 tabular-nums text-[#62695f]">{formatNumber(link.visitors)}</td><td className="py-3 pr-3 font-mono text-[10px] text-[#62695f]">/r/{link.slug}</td><td className="py-3"><button type="button" onClick={() => void copyLink(link.slug)} className={buttonClass}>{copied === link.slug ? "Copied" : "Copy"}</button></td></tr>)}</tbody></table></div> : <p className="mt-4 rounded-md border border-dashed border-[#dfe2da] px-4 py-5 text-xs text-[#858a82]">No tracked links created yet.</p>}
      </section>

      <section className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(18rem,1fr)]">
        <Trend rows={clickDailyRows} valueKey="clicks" title="Short-link clicks over time" valueLabel="clicks" timezone={timezone} />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1"><Breakdown title="Link clicks by source" rows={report.clickSources.map((row) => ({ ...row, visitors: row.clickers ?? 0, clicks: row.clicks ?? 0 }))} total={metrics.linkClicks} valueKey="clicks" empty="No tracked link clicks." /><Breakdown title="Link clicks by device" rows={report.clickDevices.map((row) => ({ ...row, visitors: row.clickers ?? 0, clicks: row.clicks ?? 0 }))} total={metrics.linkClicks} valueKey="clicks" empty="No tracked link clicks." /></div>
      </section>
      <section className="mt-4 grid gap-4 lg:grid-cols-2"><Breakdown title="Link clicks by country" rows={report.clickCountries.map((row) => ({ ...row, visitors: row.clickers ?? 0, clicks: row.clicks ?? 0 }))} total={metrics.linkClicks} valueKey="clicks" empty="No country data for link clicks." /><p className="self-start rounded-lg border border-[#e5e7e1] bg-[#f7f8f5] p-4 text-[11px] leading-5 text-[#72796e]">Visitor and clicker counts use a random first-party cookie token stored as a one-way hash. They are approximate: clearing cookies or using another browser starts a new visitor. No raw IP address or hardware identifier is stored. Local development and obvious automated previews are excluded.</p></section>
      <p className="mt-5 text-[10px] leading-5 text-[#8a9086]">Visitor/session metrics are available from the V2 rollout onward; historical page views and link clicks are retained. Google search queries are shown only when a search referrer actually includes them. Country, region, and city depend on location headers supplied by the hosting provider. Average duration excludes one-page sessions because their time on site cannot be measured reliably.</p>
    </> : null}
  </div>;
}
