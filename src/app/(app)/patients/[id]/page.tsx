"use client";
import Link from "next/link";
import { use, useState } from "react";
import { ageOf, fmtDate, fmtDateTime, inr, label, useApi } from "@/lib/client";
import { Badge, btn, Card, Empty, ErrorBox, PageHeader, Spinner, Table, td } from "@/components/ui";
import { useSession } from "@/components/useSession";
import { PatientFormModal } from "../page";

export default function PatientProfile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const me = useSession();
  const { data: p, error, loading, reload } = useApi<any>(`/api/patients/${id}`);
  const [edit, setEdit] = useState(false);
  if (loading) return <Spinner />;
  if (error || !p) return <ErrorBox text={error ?? "Not found"} />;
  const canEdit = me.role === "RECEPTION" || me.role === "ADMIN";
  const info: [string, string][] = [
    ["UHID", p.uhid], ["Age / Gender", `${ageOf(p.dateOfBirth)} yrs · ${label(p.gender)}`], ["Date of birth", fmtDate(p.dateOfBirth)],
    ["Phone", p.phone], ["Address", p.address], ["Emergency contact", `${p.emergencyName} (${p.emergencyPhone})`],
  ];
  return (
    <>
      <PageHeader title={p.fullName} subtitle={`Registered ${fmtDate(p.createdAt)}`} actions={<>
        <Link href="/patients" className={btn.secondary}>← Back</Link>
        {canEdit && <button className={btn.primary} onClick={() => setEdit(true)}>Edit</button>}
      </>} />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Demographics" className="lg:col-span-1">
          <dl className="space-y-2 text-sm">{info.map(([k, v]) => <div key={k}><dt className="text-xs text-slate-600">{k}</dt><dd className="font-medium">{v}</dd></div>)}</dl>
        </Card>
        <div className="space-y-4 lg:col-span-2">
          <Card title="Appointments">
            {!p.appointments.length ? <Empty text="No appointments yet." /> : (
              <Table head={["Date & time", "Doctor", "Reason", "Status"]}>
                {p.appointments.map((a: any) => <tr key={a.id}><td className={td}>{fmtDateTime(a.dateTime)}</td><td className={td}>{a.doctor.user.name}</td><td className={td}>{a.reason}</td><td className={td}><Badge value={a.status} /></td></tr>)}
              </Table>
            )}
          </Card>
          <Card title="Admissions & discharge">
            {!p.admissions.length ? <Empty text="No admissions." /> : (
              <Table head={["Admitted", "Bed", "Doctor", "Status", "Discharged", ""]}>
                {p.admissions.map((a: any) => (
                  <tr key={a.id}>
                    <td className={td}>{fmtDateTime(a.admissionAt)}</td><td className={td}>{a.bed.ward.name} / {a.bed.bedNumber}</td><td className={td}>{a.doctor.user.name}</td>
                    <td className={td}><Badge value={a.status} /></td><td className={td}>{a.discharge ? fmtDateTime(a.discharge.dischargeAt) : "—"}</td>
                    <td className={td}><Link className={btn.small} href={`/admissions/${a.id}`}>View</Link></td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>
          <Card title="Billing">
            {!p.bills.length ? <Empty text="No bills." /> : (
              <Table head={["Created", "Total", "Paid", "Balance", "Status"]}>
                {p.bills.map((b: any) => <tr key={b.id}><td className={td}>{fmtDate(b.createdAt)}</td><td className={td}>{inr(b.totals.total)}</td><td className={td}>{inr(b.totals.paid)}</td><td className={td}>{inr(b.totals.balance)}</td><td className={td}><Badge value={b.totals.status} /></td></tr>)}
              </Table>
            )}
          </Card>
        </div>
      </div>
      {edit && <PatientFormModal id={p.id} initial={{ fullName: p.fullName, dateOfBirth: p.dateOfBirth.slice(0, 10), gender: p.gender, phone: p.phone, address: p.address, emergencyName: p.emergencyName, emergencyPhone: p.emergencyPhone }} onClose={() => setEdit(false)} onSaved={() => { setEdit(false); reload(); }} />}
    </>
  );
}
