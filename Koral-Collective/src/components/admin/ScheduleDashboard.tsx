"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

type ScheduleEvent = {
  id: string;
  title: string;
  trail: string;
  guide: string;
  eventDate: string;
  startTime: string;
  endTime: string;
  indianPrice: number;
  foreignPrice: number;
  description: string | null;
  isPublished: boolean;
};

type Draft = Omit<ScheduleEvent, "id">;

const emptyDraft = (): Draft => ({
  title: "",
  trail: "",
  guide: "",
  eventDate: "",
  startTime: "08:00",
  endTime: "10:00",
  indianPrice: 0,
  foreignPrice: 0,
  description: "",
  isPublished: true,
});

function toLocalDateTime(value: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(value));
  const get = (type: string) => parts.find((part) => part.type === type)?.value || "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

function indiaDateTimeToIso(value: string) {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (!match) throw new Error("Enter a valid session date and time.");
  const [, year, month, day, hour, minute] = match.map(Number);
  return new Date(Date.UTC(year, month - 1, day, hour, minute) - (5 * 60 + 30) * 60_000).toISOString();
}

function displayDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}

function EventFields({
  draft,
  setDraft,
}: {
  draft: Draft;
  setDraft: (update: (current: Draft) => Draft) => void;
}) {
  const update = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };
  const fieldClass = "w-full border border-[var(--color-border-strong)] bg-white px-3 py-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-primary)]";

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="space-y-1.5 text-sm font-medium sm:col-span-2">
        <span>Event title</span>
        <input className={fieldClass} required maxLength={120} value={draft.title} onChange={(event) => update("title", event.target.value)} />
      </label>
      <label className="space-y-1.5 text-sm font-medium">
        <span>Trail <span className="font-normal text-[var(--color-text-muted)]">(optional)</span></span>
        <input className={fieldClass} maxLength={120} value={draft.trail} onChange={(event) => update("trail", event.target.value)} />
      </label>
      <label className="space-y-1.5 text-sm font-medium">
        <span>Guide</span>
        <input className={fieldClass} required maxLength={120} value={draft.guide} onChange={(event) => update("guide", event.target.value)} />
      </label>
      <label className="space-y-1.5 text-sm font-medium">
        <span>Date</span>
        <input className={fieldClass} type="datetime-local" required value={draft.eventDate} onChange={(event) => update("eventDate", event.target.value)} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="space-y-1.5 text-sm font-medium">
          <span>Start time</span>
          <input className={fieldClass} type="time" required value={draft.startTime} onChange={(event) => update("startTime", event.target.value)} />
        </label>
        <label className="space-y-1.5 text-sm font-medium">
          <span>End time</span>
          <input className={fieldClass} type="time" required value={draft.endTime} onChange={(event) => update("endTime", event.target.value)} />
        </label>
      </div>
      <label className="space-y-1.5 text-sm font-medium">
        <span>Indian price (INR)</span>
        <input className={fieldClass} type="number" min="0" step="1" required value={draft.indianPrice} onChange={(event) => update("indianPrice", Number(event.target.value))} />
      </label>
      <label className="space-y-1.5 text-sm font-medium">
        <span>Foreign traveller price (INR)</span>
        <input className={fieldClass} type="number" min="0" step="1" required value={draft.foreignPrice} onChange={(event) => update("foreignPrice", Number(event.target.value))} />
      </label>
      <label className="space-y-1.5 text-sm font-medium sm:col-span-2">
        <span>Description <span className="font-normal text-[var(--color-text-muted)]">(optional)</span></span>
        <textarea className={fieldClass} rows={3} maxLength={2000} value={draft.description ?? ""} onChange={(event) => update("description", event.target.value)} />
      </label>
      <label className="flex items-center gap-2 text-sm font-medium sm:col-span-2">
        <input type="checkbox" checked={draft.isPublished} onChange={(event) => update("isPublished", event.target.checked)} className="h-4 w-4 accent-[var(--color-brand-primary)]" />
        Published on the public schedule
      </label>
    </div>
  );
}

function EventsTab() {
  const [events, setEvents] = useState<ScheduleEvent[]>([]);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [listMode, setListMode] = useState<"upcoming" | "past" | "all">("upcoming");
  const [selectedDate, setSelectedDate] = useState("");

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/events", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load events.");
      setEvents(result.events);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load events.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadEvents(); }, [loadEvents]);

  function startEditing(event: ScheduleEvent) {
    setEditingId(event.id);
    setDraft({
      ...event,
      eventDate: toLocalDateTime(event.eventDate),
      description: event.description ?? "",
    });
    setNotice("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function resetForm() {
    setEditingId(null);
    setDraft(emptyDraft());
  }

  async function saveEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(editingId ? `/api/admin/events/${editingId}` : "/api/admin/events", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...draft, eventDate: indiaDateTimeToIso(draft.eventDate) }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save event.");
      setNotice(editingId ? "Event updated." : "Event created.");
      resetForm();
      await loadEvents();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save event.");
    } finally {
      setSaving(false);
    }
  }

  async function updateEvent(event: ScheduleEvent, patch: Partial<Draft>) {
    setBusyId(event.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/admin/events/${event.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...event,
          ...patch,
          eventDate: indiaDateTimeToIso(toLocalDateTime(event.eventDate)),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not update event.");
      setEvents((current) => current.map((item) => item.id === event.id ? result.event : item));
      setNotice(patch.isPublished === undefined ? "Event updated." : patch.isPublished ? "Event published." : "Event unpublished.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update event.");
    } finally {
      setBusyId(null);
    }
  }

  async function deleteEvent(event: ScheduleEvent) {
    if (!window.confirm(`Delete “${event.title}”? This cannot be undone.`)) return;
    setBusyId(event.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/admin/events/${event.id}`, { method: "DELETE" });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || "Could not delete event.");
      }
      setEvents((current) => current.filter((item) => item.id !== event.id));
      if (editingId === event.id) resetForm();
      setNotice("Event deleted.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete event.");
    } finally {
      setBusyId(null);
    }
  }

  const buttonClass = "border border-[var(--color-border-strong)] px-3 py-2 text-xs font-semibold transition-colors hover:bg-[var(--color-bg-subtle)] disabled:cursor-wait disabled:opacity-50";
  const now = Date.now();
  const filteredEvents = events.filter((event) => {
    const eventTime = new Date(event.eventDate).getTime();
    const localDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(event.eventDate));
    return (listMode === "all" || (listMode === "upcoming" ? eventTime >= now : eventTime < now)) && (!selectedDate || localDate === selectedDate);
  }).sort((a, b) => listMode === "past" ? new Date(b.eventDate).getTime() - new Date(a.eventDate).getTime() : new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime());

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-16 pt-6 sm:px-6 sm:pt-8 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-border-strong)] pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--color-text-muted)]">Workspace / Schedule</p>
          <h1 className="mt-1 font-serif font-medium">Event schedule</h1>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">Create and manage public sessions. Times are shown in India Standard Time (IST).</p>
        </div>
        <div className="text-right text-xs text-[var(--color-text-muted)]"><span className="font-semibold text-[var(--color-text-primary)]">{events.filter((event) => new Date(event.eventDate).getTime() >= now).length}</span> upcoming <span className="mx-1">·</span> <span className="font-semibold text-[var(--color-text-primary)]">{events.length}</span> total</div>
      </div>

      <div className="mt-8 grid items-start gap-10 lg:grid-cols-[minmax(18rem,0.8fr)_minmax(0,1.2fr)]">
        <section className="border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-5 sm:p-7" aria-labelledby="event-form-heading">
          <h2 id="event-form-heading" className="font-serif text-2xl font-medium">{editingId ? "Edit event" : "Create event"}</h2>
          <form onSubmit={saveEvent} className="mt-6 space-y-5">
            <EventFields draft={draft} setDraft={setDraft} />
            {error ? <p role="alert" className="text-sm text-red-800">{error}</p> : null}
            {notice ? <p role="status" className="text-sm text-[var(--color-brand-primary)]">{notice}</p> : null}
            <div className="flex flex-wrap gap-3">
              <button disabled={saving} className="bg-[var(--color-brand-primary)] px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-wait disabled:opacity-60">
                {saving ? "Saving…" : editingId ? "Save changes" : "Create event"}
              </button>
              {editingId ? <button type="button" disabled={saving} onClick={resetForm} className={buttonClass}>Cancel edit</button> : null}
            </div>
          </form>
        </section>

        <section aria-labelledby="events-list-heading">
          <div className="flex items-center justify-between gap-4">
            <h2 id="events-list-heading" className="font-serif text-2xl font-medium">Sessions <span className="font-sans text-sm font-normal text-[var(--color-text-muted)]">({filteredEvents.length})</span></h2>
            <button type="button" onClick={() => void loadEvents()} disabled={loading} className={buttonClass}>{loading ? "Loading…" : "Refresh"}</button>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {(["upcoming", "past", "all"] as const).map((mode) => <button key={mode} type="button" onClick={() => setListMode(mode)} aria-pressed={listMode === mode} className={`rounded-md border px-3 py-2 text-xs font-semibold capitalize ${listMode === mode ? "border-[var(--color-brand-primary)] bg-[var(--color-brand-primary)] text-white" : buttonClass}`}>{mode}</button>)}
            <label className="ml-auto flex items-center gap-2 text-xs text-[var(--color-text-muted)]"><span>Filter date (IST)</span><input type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} className="border border-[var(--color-border-strong)] bg-white px-2 py-1.5 text-xs" />{selectedDate ? <button type="button" onClick={() => setSelectedDate("")} className="underline">Clear</button> : null}</label>
          </div>
          {loading ? <p className="mt-5 text-sm text-[var(--color-text-muted)]" role="status">Loading events…</p> : null}
          {!loading && !events.length ? <p className="mt-5 border border-dashed border-[var(--color-border-strong)] p-6 text-sm text-[var(--color-text-muted)]">No events yet. Create one using the form.</p> : null}
          {!loading && events.length > 0 && !filteredEvents.length ? <p className="mt-5 border border-dashed border-[var(--color-border-strong)] p-6 text-sm text-[var(--color-text-muted)]">No sessions match this date and view.</p> : null}
          <ul className="mt-5 space-y-4">
            {filteredEvents.map((event) => (
              <li key={event.id} className="border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-serif text-xl font-medium">{event.title}</h3>
                    <p className="mt-1 text-sm text-[var(--color-text-muted)]">{event.trail ? `${event.trail} · ` : ""}{displayDate(event.eventDate)}</p>
                    <p className="mt-1 text-xs text-[var(--color-text-muted)]">{event.startTime}–{event.endTime} · ₹{event.indianPrice.toLocaleString("en-IN")} / ₹{event.foreignPrice.toLocaleString("en-IN")}</p>
                  </div>
                  <span className={`shrink-0 border px-2.5 py-1 text-xs font-semibold ${event.isPublished ? "border-green-800/30 bg-green-50 text-green-900" : "border-[var(--color-border-strong)] text-[var(--color-text-muted)]"}`}>
                    {event.isPublished ? "Published" : "Draft"}
                  </span>
                </div>
                {event.description ? <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[var(--color-text-muted)]">{event.description}</p> : null}
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" disabled={busyId === event.id} onClick={() => startEditing(event)} className={buttonClass}>Edit</button>
                  <button type="button" disabled={busyId === event.id} onClick={() => void updateEvent(event, { isPublished: !event.isPublished })} className={buttonClass}>
                    {busyId === event.id ? "Saving…" : event.isPublished ? "Unpublish" : "Publish"}
                  </button>
                  <button type="button" disabled={busyId === event.id} onClick={() => void deleteEvent(event)} className="border border-red-800/40 px-3 py-2 text-xs font-semibold text-red-900 transition-colors hover:bg-red-50 disabled:cursor-wait disabled:opacity-50">Delete</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

type AdminReview = { id: string; text: string; isPublished: boolean; createdAt: string };

function displayDateTime(value: string) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(value));
}

function ReviewsTab() {
  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [listMode, setListMode] = useState<"all" | "pending" | "published">("all");

  const loadReviews = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/reviews", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load reviews.");
      setReviews(result.reviews);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load reviews.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadReviews(); }, [loadReviews]);

  async function setPublished(review: AdminReview, isPublished: boolean) {
    setBusyId(review.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/reviews", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: review.id, isPublished }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not update review.");
      setReviews((current) => current.map((item) => item.id === review.id ? result.review : item));
      setNotice(isPublished ? "Review published." : "Review unpublished.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update review.");
    } finally {
      setBusyId(null);
    }
  }

  async function deleteReview(review: AdminReview) {
    if (!window.confirm("Delete this review? This cannot be undone.")) return;
    setBusyId(review.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/reviews", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: review.id }),
      });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || "Could not delete review.");
      }
      setReviews((current) => current.filter((item) => item.id !== review.id));
      setNotice("Review deleted.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete review.");
    } finally {
      setBusyId(null);
    }
  }

  const buttonClass = "border border-[var(--color-border-strong)] px-3 py-2 text-xs font-semibold transition-colors hover:bg-[var(--color-bg-subtle)] disabled:cursor-wait disabled:opacity-50";
  const filteredReviews = reviews.filter((review) => listMode === "all" || (listMode === "published" ? review.isPublished : !review.isPublished));

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-16 pt-6 sm:px-6 sm:pt-8 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-border-strong)] pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--color-text-muted)]">Workspace / Reviews</p>
          <h1 className="mt-1 font-serif font-medium">Reviews</h1>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">Reviews left by walkers. Only published reviews appear on the Offerings page. Times are shown in India Standard Time (IST).</p>
        </div>
        <div className="text-right text-xs text-[var(--color-text-muted)]"><span className="font-semibold text-[var(--color-text-primary)]">{reviews.filter((review) => !review.isPublished).length}</span> pending <span className="mx-1">·</span> <span className="font-semibold text-[var(--color-text-primary)]">{reviews.length}</span> total</div>
      </div>

      <section className="mt-8" aria-labelledby="reviews-list-heading">
        <div className="flex items-center justify-between gap-4">
          <h2 id="reviews-list-heading" className="font-serif text-2xl font-medium">Reviews <span className="font-sans text-sm font-normal text-[var(--color-text-muted)]">({filteredReviews.length})</span></h2>
          <button type="button" onClick={() => void loadReviews()} disabled={loading} className={buttonClass}>{loading ? "Loading…" : "Refresh"}</button>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {(["all", "pending", "published"] as const).map((mode) => <button key={mode} type="button" onClick={() => setListMode(mode)} aria-pressed={listMode === mode} className={`rounded-md border px-3 py-2 text-xs font-semibold capitalize ${listMode === mode ? "border-[var(--color-brand-primary)] bg-[var(--color-brand-primary)] text-white" : buttonClass}`}>{mode}</button>)}
        </div>
        {error ? <p role="alert" className="mt-5 text-sm text-red-800">{error}</p> : null}
        {notice ? <p role="status" className="mt-5 text-sm text-[var(--color-brand-primary)]">{notice}</p> : null}
        {loading ? <p className="mt-5 text-sm text-[var(--color-text-muted)]" role="status">Loading reviews…</p> : null}
        {!loading && !error && !reviews.length ? <p className="mt-5 border border-dashed border-[var(--color-border-strong)] p-6 text-sm text-[var(--color-text-muted)]">No reviews yet. They will appear here when walkers submit them.</p> : null}
        {!loading && reviews.length > 0 && !filteredReviews.length ? <p className="mt-5 border border-dashed border-[var(--color-border-strong)] p-6 text-sm text-[var(--color-text-muted)]">No reviews match this view.</p> : null}
        <ul className="mt-5 space-y-4">
          {filteredReviews.map((review) => (
            <li key={review.id} className="border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <p className="text-sm text-[var(--color-text-muted)]">Submitted {displayDateTime(review.createdAt)}</p>
                <span className={`shrink-0 border px-2.5 py-1 text-xs font-semibold ${review.isPublished ? "border-green-800/30 bg-green-50 text-green-900" : "border-[var(--color-border-strong)] text-[var(--color-text-muted)]"}`}>
                  {review.isPublished ? "Published" : "Pending"}
                </span>
              </div>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[var(--color-text-muted)]">{review.text}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" disabled={busyId === review.id} onClick={() => void setPublished(review, !review.isPublished)} className={buttonClass}>
                  {busyId === review.id ? "Saving…" : review.isPublished ? "Unpublish" : "Publish"}
                </button>
                <button type="button" disabled={busyId === review.id} onClick={() => void deleteReview(review)} className="border border-red-800/40 px-3 py-2 text-xs font-semibold text-red-900 transition-colors hover:bg-red-50 disabled:cursor-wait disabled:opacity-50">Delete</button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function ScheduleDashboard() {
  const [activeTab, setActiveTab] = useState<"events" | "reviews">("events");
  const tabs = [{ id: "events", label: "Events" }, { id: "reviews", label: "Reviews" }] as const;

  return (
    <div>
      <nav aria-label="Schedule sections" className="mx-auto flex w-full max-w-7xl gap-2 px-4 pt-6 sm:px-6 sm:pt-8 lg:px-8">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            aria-pressed={activeTab === tab.id}
            className={`rounded-md border px-4 py-2 text-sm font-semibold transition-colors ${activeTab === tab.id ? "border-[var(--color-brand-primary)] bg-[var(--color-brand-primary)] text-white" : "border-[var(--color-border-strong)] hover:bg-[var(--color-bg-subtle)]"}`}
          >
            {tab.label}
          </button>
        ))}
      </nav>
      {/* Both stay mounted so an event being edited isn't lost when switching tabs */}
      <div hidden={activeTab !== "events"}><EventsTab /></div>
      <div hidden={activeTab !== "reviews"}><ReviewsTab /></div>
    </div>
  );
}
