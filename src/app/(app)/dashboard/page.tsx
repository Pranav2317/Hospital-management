"use client";
import Link from "next/link";
import { inr, useApi } from "@/lib/client";
import { Card, ErrorBox, PageHeader, Spinner } from "@/components/ui";

type D = { totalPatients: number; todaysAppointments: number; beds: { available: number; occupied: number; cleaning: number; maintenance: number }; activeAdmissions: number; pendingDues: number };

export default function Dashboard() {
  const { data, error, loading } = useApi<D>("/api/dashboard");
  if (loading) return <Spinner />;
  if (error || !data) return <ErrorBox text={error ?? "Failed to load"} />;
  const cards = [
    { t: "Total patients", v: data.totalPatients, href: "/patients", c: "text-teal-700" },
    { t: "Today's appointments", v: data.todaysAppointments, href: "/appointments", c: "text-blue-700" },
    { t: "Beds available", v: data.beds.available, href: "/beds", c: "text-emerald-700", sub: `${data.beds.occupied} occupied · ${data.beds.cleaning} cleaning · ${data.beds.maintenance} maintenance` },
    { t: "Active admissions", v: data.activeAdmissions, href: "/admissions", c: "text-indigo-700" },
    { t: "Pending dues", v: inr(data.pendingDues), href: "/billing", c: "text-red-700" },
  ];
  return (
    <>
      <PageHeader title="Dashboard" subtitle="Hospital overview" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((c) => (
          <Link key={c.t} href={c.href} className="block rounded-lg border border-slate-200 bg-white p-5 shadow-sm hover:border-teal-600">
            <p className="text-sm text-slate-600">{c.t}</p>
            <p className={`mt-1 text-3xl font-semibold ${c.c}`}>{c.v}</p>
            {c.sub && <p className="mt-1 text-xs text-slate-600">{c.sub}</p>}
          </Link>
        ))}
      </div>
      <Card title="Quick workflow guide" className="mt-6">
        <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-700">
          <li>Register a patient (Patients) — a unique UHID is generated.</li>
          <li>Book an appointment, check the patient in, then the doctor records the consultation.</li>
          <li>Admit the patient to an available bed (Admissions); the bed becomes Occupied.</li>
          <li>Add charges and record payments (Billing / admission page).</li>
          <li>Discharge — blocked while dues remain unless an Admin override is recorded. The bed is released.</li>
        </ol>
      </Card>
    </>
  );
}
