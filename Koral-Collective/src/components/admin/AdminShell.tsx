"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";

const navItems = [
  { href: "/admin/schedule", label: "Schedule", icon: "▦" },
  { href: "/admin/analytics", label: "Analytics", icon: "↗" },
];

function Navigation({ close }: { close?: () => void }) {
  const pathname = usePathname();
  return <nav aria-label="Admin navigation" className="space-y-1">
    {navItems.map((item) => {
      const active = pathname === item.href;
      return <Link key={item.href} href={item.href} onClick={close} aria-current={active ? "page" : undefined}
        className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${active ? "bg-[var(--color-brand-primary)] text-white" : "text-[var(--color-text-muted)] hover:bg-[var(--color-bg-base)] hover:text-[var(--color-text-primary)]"}`}>
        <span aria-hidden="true" className="w-5 text-center text-base">{item.icon}</span>{item.label}
      </Link>;
    })}
  </nav>;
}

async function signOut() {
  await fetch("/api/admin/auth", { method: "DELETE" });
  window.location.assign("/admin/login");
}

export function AdminShell({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();
  const currentLabel = navItems.find((item) => item.href === pathname)?.label || "Admin";
  return <div className="min-h-[calc(100vh-2rem)] bg-[#f7f7f5] text-[#252822] lg:flex">
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-[#e4e5df] bg-white lg:flex">
      <div className="border-b border-[#ecece8] px-6 py-5">
        <Link href="/admin/schedule" className="block text-sm font-semibold tracking-wide text-[#293328]">THE KORAL COLLECTIVE</Link>
        <p className="mt-1 text-xs text-[#777c73]">Administration</p>
      </div>
      <div className="px-4 py-5"><p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#969a91]">Workspace</p><Navigation /></div>
      <div className="mt-auto border-t border-[#ecece8] p-4">
        <div className="mb-3 flex items-center gap-3 px-2"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#ecefe8] text-sm font-semibold text-[#475342]">A</span><div><p className="text-sm font-medium">Admin</p><p className="text-xs text-[#777c73]">Koral Collective</p></div></div>
        <button type="button" onClick={() => void signOut()} className="w-full rounded-md px-3 py-2 text-left text-sm text-[#62675f] transition-colors hover:bg-[#f4f4f1]">Sign out</button>
      </div>
    </aside>

    <div className="min-w-0 flex-1 lg:pl-64">
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#e4e5df] bg-white px-4 sm:px-6 lg:hidden">
        <div><p className="text-sm font-semibold">{currentLabel}</p><p className="text-[10px] text-[#777c73]">Admin workspace</p></div>
        <button type="button" onClick={() => setMobileOpen((value) => !value)} aria-expanded={mobileOpen} aria-controls="admin-mobile-navigation" className="rounded border border-[#dfe1d9] px-3 py-1.5 text-xs font-medium">{mobileOpen ? "Close" : "Menu"}</button>
      </header>
      {mobileOpen ? <div id="admin-mobile-navigation" className="fixed inset-x-0 top-14 z-30 border-b border-[#e4e5df] bg-white p-4 shadow-lg lg:hidden"><Navigation close={() => setMobileOpen(false)} /><div className="mt-3 border-t border-[#ecece8] pt-3"><p className="px-3 text-xs text-[#777c73]">Signed in as Admin</p><button type="button" onClick={() => void signOut()} className="mt-2 w-full rounded-md px-3 py-2 text-left text-sm text-[#62675f] hover:bg-[#f4f4f1]">Sign out</button></div></div> : null}
      <div className="min-h-[calc(100vh-3.5rem)]">{children}</div>
    </div>
  </div>;
}
