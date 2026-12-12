"use client";

import { useState } from "react";

import type { TeamGroup } from "@/content/types";

type TeamAccordionProps = {
  groups: TeamGroup[];
};

/**
 * Team member portraits hosted on ImageKit.
 *
 * We map by name so the existing content data does not need
 * to be modified just to add the images.
 */
const teamImages: Record<string, string> = {
  "Shreyas Kolpe":
    "https://ik.imagekit.io/x2vw2cavz/thekoralcollective/team/Shreyas.jpg?updatedAt=1795533432112",

  "Sharvani Bhat":
    "https://ik.imagekit.io/x2vw2cavz/thekoralcollective/team/Sharvani.jpg.jpeg?updatedAt=1795533430976",

  "Sriram K":
    "https://ik.imagekit.io/x2vw2cavz/thekoralcollective/team/Sriram.png?updatedAt=1795533419368",

  Vishwas:
    "https://ik.imagekit.io/x2vw2cavz/thekoralcollective/team/Vishwas.jpeg?updatedAt=1795533424904",

  "Murugeshi T":
    "https://ik.imagekit.io/x2vw2cavz/thekoralcollective/team/Murugeshi%20bnw.jpg?updatedAt=1795533425290",

  // Existing portrait for Thushar.
  Thushar:
    "https://ik.imagekit.io/x2vw2cavz/thekoralcollective/team/thushar.jpeg?updatedAt=1795533424978",

  "Shravya Hegde":
    "https://ik.imagekit.io/x2vw2cavz/thekoralcollective/team/Shravya.jpg.jpeg?updatedAt=1795533419155",

  "Raisah Dilkush":
    "https://ik.imagekit.io/x2vw2cavz/thekoralcollective/team/Raisah.jpeg?updatedAt=1795533419106",

  "Meghna Rohit Amin":
    "https://ik.imagekit.io/x2vw2cavz/thekoralcollective/team/Meghna.png?updatedAt=1795533425128",

  "Aparna Ashokan":
    "https://ik.imagekit.io/x2vw2cavz/thekoralcollective/team/Aparna.jpeg?updatedAt=1795533419087",

  "Aaina Amin":
    "https://ik.imagekit.io/x2vw2cavz/thekoralcollective/team/Aaina_Amin.jpg?updatedAt=1795533425209",

  "Laxmi Priya":
    "https://ik.imagekit.io/x2vw2cavz/thekoralcollective/team/Laxmi.jpg?updatedAt=1795533419182",
};

export function TeamAccordion({ groups }: TeamAccordionProps) {
  const memberIds = groups.flatMap((group) =>
    group.members.map((member) => member.id),
  );

  const [openMembers, setOpenMembers] = useState<string[]>([]);
  const areAllMembersOpen = memberIds.length > 0 && openMembers.length === memberIds.length;

  const toggleMember = (memberId: string) => {
    setOpenMembers((current) =>
      current.includes(memberId)
        ? current.filter((id) => id !== memberId)
        : [...current, memberId],
    );
  };

  const setAllOpen = (shouldOpen: boolean) => {
    setOpenMembers(shouldOpen ? memberIds : []);
  };

  return (
    <section aria-labelledby="team-heading" className="mt-20">
      {/* Section heading */}
      <div className="flex items-end justify-between gap-6 border-b border-[var(--color-border-strong)] pb-4">
        <h2
          id="team-heading"
          className="text-3xl font-serif font-medium text-[var(--color-text-primary)] sm:text-4xl"
        >
          The team
        </h2>

        <div className="flex gap-4 text-xs font-medium tracking-[0.14em] text-[var(--color-text-muted)]">
          <button
            type="button"
            onClick={() => setAllOpen(!areAllMembersOpen)}
            className="underline underline-offset-4 hover:text-[var(--color-brand-primary)]"
          >
            {areAllMembersOpen ? "Collapse all" : "Expand all"}
          </button>
        </div>
      </div>

      {/* Team groups */}
      {groups.map((group) => (
        <div
          key={group.title}
          className="grid border-b border-[var(--color-border-subtle)] lg:grid-cols-[minmax(9rem,0.35fr)_1fr]"
        >
          {/* Group label */}
          <div className="flex items-center justify-center pt-8 lg:pt-0">
            <h3 className="text-center text-xs font-medium text-[var(--color-brand-primary)]">
              {group.title}
            </h3>
          </div>

          {/* Members */}
          <div>
            {group.members.map((member) => {
              const isOpen = openMembers.includes(member.id);
              const imageUrl = teamImages[member.name];

              return (
                <article
                  key={member.id}
                  className="border-b border-[var(--color-border-subtle)] last:border-b-0"
                >
                  {/* Member header */}
                  <div className="flex items-center justify-between gap-6 py-5 sm:py-6">
                    <h4 className="font-serif text-2xl text-[var(--color-text-primary)] sm:text-3xl">
                      {member.name}
                    </h4>

                    <button
                      type="button"
                      onClick={() => toggleMember(member.id)}
                      aria-expanded={isOpen}
                      aria-controls={`${member.id}-profile`}
                      aria-label={`${isOpen ? "Collapse" : "Expand"} profile for ${member.name}`}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--color-border-strong)] text-2xl font-light leading-none text-[var(--color-brand-primary)] transition-colors hover:bg-[var(--color-brand-primary)] hover:text-[var(--color-text-inverse)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-primary)] focus-visible:ring-offset-2"
                    >
                      {isOpen ? "×" : "+"}
                    </button>
                  </div>

                  {/* Member profile */}
                  <div
                    id={`${member.id}-profile`}
                    hidden={!isOpen}
                    className="pb-8"
                  >
                    <div className="grid gap-8 lg:grid-cols-[1fr_15rem] lg:gap-12">
                      {/* Bio */}
                      <div className="max-w-2xl">
                        <p className="text-sm font-medium text-[var(--color-brand-primary)] sm:text-base">
                          {member.role}
                        </p>

                        {member.details ? (
                          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                            {member.details}
                          </p>
                        ) : null}

                        <p className="mt-5 text-base leading-relaxed text-[var(--color-text-muted)]">
                          {member.bio}
                        </p>
                      </div>

                      {/* Portrait */}
                      <div className="relative aspect-[4/5] min-h-56 overflow-hidden border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)]">
                        {imageUrl ? (
                          <img
                            src={imageUrl}
                            alt={`${member.name} portrait`}
                            className="h-full w-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <div className="flex h-full items-end p-4">
                            <span className="text-[10px] tracking-[0.16em] text-[var(--color-text-subtle)]">
                              Portrait to come
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      ))}
    </section>
  );
}
