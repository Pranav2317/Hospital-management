"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ToastProvider } from "./ui";

type Role = "ADMIN" | "RECEPTION" | "DOCTOR" | "NURSE" | "BILLING";
const NAV: { href: string; label: string; roles: Role[] | "all" }[] = [
  { href: "/dashboard", label: "Dashboard", roles: "all" },
  { href: "/patients", label: "Patients", roles: ["ADMIN", "RECEPTION", "DOCTOR", "NURSE", "BILLING"] },
  { href: "/appointments", label: "Appointments", roles: ["ADMIN", "RECEPTION", "DOCTOR"] },
  { href: "/doctors", label: "Doctors", roles: "all" },
  { href: "/admissions", label: "Admissions (IPD)", roles: ["ADMIN", "RECEPTION", "DOCTOR", "NURSE", "BILLING"] },
  { href: "/beds", label: "Wards & Beds", roles: ["ADMIN", "RECEPTION", "DOCTOR", "NURSE"] },
  { href: "/billing", label: "Billing", roles: ["ADMIN", "BILLING", "RECEPTION"] },
];

export default function AppShell({ user, children }: { user: { name: string; role: Role }; children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const items = NAV.filter((n) => n.roles === "all" || n.roles.includes(user.role));

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const nav = (
    <nav aria-label="Main" className="flex flex-col gap-1 p-3">
      {items.map((n) => {
        const active = path === n.href || path.startsWith(n.href + "/");
        return (
          <Link key={n.href} href={n.href} onClick={() => setOpen(false)} aria-current={active ? "page" : undefined}
            className={`rounded-md px-3 py-2 text-sm font-medium ${active ? "bg-teal-700 text-white" : "text-slate-200 hover:bg-slate-700"}`}>
            {n.label}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <ToastProvider>
      <div className="flex min-h-screen">
        <aside className="hidden w-60 shrink-0 flex-col bg-slate-900 md:flex">
          <div className="px-5 py-4 text-lg font-semibold text-white">🏥 HIMS</div>
          {nav}
        </aside>
        {open && (
          <div className="fixed inset-0 z-40 md:hidden" onClick={() => setOpen(false)}>
            <div className="absolute inset-0 bg-slate-900/50" />
            <aside className="relative h-full w-64 bg-slate-900" onClick={(e) => e.stopPropagation()}>
              <div className="px-5 py-4 text-lg font-semibold text-white">🏥 HIMS</div>
              {nav}
            </aside>
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
            <button className="rounded p-2 text-slate-700 hover:bg-slate-100 md:hidden" aria-label="Open menu" onClick={() => setOpen(true)}>☰</button>
            <div className="ml-auto flex items-center gap-3 text-sm">
              <span className="text-slate-700"><span className="font-medium">{user.name}</span> · <span className="rounded bg-slate-100 px-2 py-0.5 text-xs">{user.role}</span></span>
              <button onClick={logout} className="rounded-md border border-slate-300 px-3 py-1.5 text-slate-700 hover:bg-slate-50">Log out</button>
            </div>
          </header>
          <main className="min-w-0 flex-1 bg-slate-50 p-4 md:p-6">{children}</main>
        </div>
      </div>
    </ToastProvider>
  );
}
