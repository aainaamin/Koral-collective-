"use client";

import { useState, type FormEvent } from "react";

import { Section } from "@/components/ui/Section";

type Status = "idle" | "sending" | "sent" | "error";

export default function ReviewPage() {
  const [text, setText] = useState("");
  const [website, setWebsite] = useState(""); // hidden trap field for bots
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!text.trim() || status === "sending") return;

    setStatus("sending");
    setMessage("");
    try {
      const response = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, website }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error || "Something went wrong. Please try again.");
      }
      setText("");
      setStatus("sent");
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "Something went wrong. Please try again.");
      setStatus("error");
    }
  }

  return (
    <Section
      as="section"
      aria-labelledby="review-heading"
      containerSize="narrow"
      className="min-h-screen bg-[var(--color-bg-base)] pt-32 sm:pt-40 lg:pt-40"
    >
      {/* Same classes as the Offerings and FAQs page titles */}
      <h1 id="review-heading" className="mt-4 font-serif font-medium text-[var(--color-text-primary)]">
        Leave a review
      </h1>

      {status === "sent" ? (
        <p role="status" className="mt-6 text-base leading-relaxed text-[var(--color-text-muted)] sm:text-lg">
          Thank you! Your review has been received. We will read it and, once approved, it may be shown on our
          Offerings page.
        </p>
      ) : (
        <>
          <p className="mt-6 text-base leading-relaxed text-[var(--color-text-muted)] sm:text-lg">
            Thank you for walking with us! Please tell us about your experience
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <label htmlFor="review-text" className="sr-only">
              Your review
            </label>
            <textarea
              id="review-text"
              value={text}
              onChange={(event) => setText(event.target.value)}
              maxLength={1000}
              rows={7}
              required
              className="w-full border border-[var(--color-border-strong)] bg-[var(--color-bg-surface)] p-4 font-sans text-base leading-relaxed text-[var(--color-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-primary)] focus-visible:ring-offset-2"
            />

            <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
              <label>
                Website
                <input type="text" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} />
              </label>
            </div>

            {status === "error" ? (
              <p role="alert" className="text-sm text-red-800">
                {message}
              </p>
            ) : null}

            {/* Same classes as the "Book a spot" primary button on the Offerings page */}
            <button
              type="submit"
              disabled={status === "sending" || !text.trim()}
              className="inline-flex cursor-pointer items-center border border-[var(--color-brand-primary)] bg-[var(--color-brand-primary)] px-4 py-2.5 font-sans text-sm font-medium tracking-wide text-[var(--color-text-inverse)] transition-colors hover:bg-transparent hover:text-[var(--color-brand-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-primary)] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50"
            >
              {status === "sending" ? "Sharing…" : "Share"}
            </button>
          </form>
        </>
      )}
    </Section>
  );
}
