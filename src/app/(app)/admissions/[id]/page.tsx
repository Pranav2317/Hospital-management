"use client";
import Link from "next/link";
import { use, useState } from "react";
import { ageOf, api, fmtDateTime, inr, toLocalInput, useApi } from "@/lib/client";
import BillPanel from "@/components/BillPanel";
import { Badge, btn, Card, Confirm, ErrorBox, Field, inputCls, PageHeader, Spinner, useToast } from "@/components/ui";
import { useSession } from "@/components/useSession";

export default function AdmissionDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const me = useSession();
  const toast = useToast();
  const { data: a, error, loading, reload } = useApi<any>(`/api/admissions/${id}`);
  const [f, setF] = useState({ dischargeAt: toLocalInput(), diagnosis: "", summary: "", advice: "", followUp: "", overrideReason: "" });
  const [err, setErr] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  if (loading) return <Spinner />;
  if (error || !a) return <ErrorBox text={error ?? "Not found"} />;

  const active = a.status === "ADMITTED";
  const balance = a.bill?.totals.balance ?? 0;
  const isAdmin = me.role === "ADMIN";
  const blocked = balance > 0 && !(isAdmin && f.overrideReason.trim().length >= 10);
  const canDischarge = active && ["ADMIN", "DOCTOR", "RECEPTION", "NURSE", "BILLING"].includes(me.role);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  async function discharge() {
    setConfirm(false); setBusy(true); setErr("");
    try {
      await api(`/api/admissions/${id}/discharge`, "POST", { ...f, dischargeAt: new Date(f.dischargeAt).toISOString(), overrideReason: f.overrideReason.trim() || undefined, followUp: f.followUp || undefined });
      toast("ok", "Patient discharged and bed released");
      reload();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <>
      <PageHeader title={`Admission — ${a.patient.fullName}`} subtitle={`${a.patient.uhid} · ${ageOf(a.patient.dateOfBirth)} yrs`} actions={<Link href="/admissions" className={btn.secondary}>← Back</Link>} />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Admission details" className="self-start">
          <dl className="space-y-2 text-sm">
            <div><dt className="text-xs text-slate-600">Status</dt><dd><Badge value={a.status} /></dd></div>
            <div><dt className="text-xs text-slate-600">Bed</dt><dd className="font-medium">{a.bed.ward.name} / {a.bed.bedNumber}</dd></div>
            <div><dt className="text-xs text-slate-600">Attending doctor</dt><dd>{a.doctor.user.name} ({a.department})</dd></div>
            <div><dt className="text-xs text-slate-600">Admitted</dt><dd>{fmtDateTime(a.admissionAt)}</dd></div>
            <div><dt className="text-xs text-slate-600">Reason</dt><dd>{a.reason}</dd></div>
            {a.discharge && <><div><dt className="text-xs text-slate-600">Discharged</dt><dd>{fmtDateTime(a.discharge.dischargeAt)} ({a.discharge.finalStatus.replace(/_/g, " ").toLowerCase()})</dd></div>
              <div><dt className="text-xs text-slate-600">Diagnosis</dt><dd>{a.discharge.diagnosis}</dd></div><div><dt className="text-xs text-slate-600">Summary</dt><dd>{a.discharge.summary}</dd></div>
              <div><dt className="text-xs text-slate-600">Advice</dt><dd>{a.discharge.advice}</dd></div>{a.discharge.followUp && <div><dt className="text-xs text-slate-600">Follow-up</dt><dd>{a.discharge.followUp}</dd></div>}
              {a.discharge.overrideReason && <div className="rounded bg-amber-50 p-2 text-amber-900"><dt className="text-xs font-medium">Admin override reason (audited)</dt><dd>{a.discharge.overrideReason}</dd></div>}</>}
          </dl>
        </Card>
        <div className="space-y-4 lg:col-span-2">
          {a.bill && <BillPanel bill={a.bill} onChange={reload} readOnly={!active && me.role !== "ADMIN" && me.role !== "BILLING"} />}
          {canDischarge && (
            <Card title="Discharge">
              <div className="mb-3 rounded-md bg-slate-50 p-3 text-sm">Final bill <b>{inr(a.bill?.totals.total ?? 0)}</b> · Paid <b>{inr(a.bill?.totals.paid ?? 0)}</b> · Outstanding <b className={balance > 0 ? "text-red-700" : "text-emerald-700"}>{inr(balance)}</b></div>
              {balance > 0 && <div className="mb-3"><ErrorBox text={isAdmin ? "Outstanding dues. As Admin you may override by entering a reason (min 10 characters); it will be audited." : "Discharge is blocked until the outstanding balance is settled. Only an Admin can override."} /></div>}
              {err && <div className="mb-3"><ErrorBox text={err} /></div>}
              <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); setConfirm(true); }}>
                <Field label="Discharge date & time *">{(i) => <input id={i} type="datetime-local" required className={inputCls} value={f.dischargeAt} onChange={set("dischargeAt")} />}</Field>
                <Field label="Follow-up">{(i) => <input id={i} className={inputCls} placeholder="e.g. OPD review in 7 days" value={f.followUp} onChange={set("followUp")} />}</Field>
                <Field label="Final diagnosis *">{(i) => <textarea id={i} required rows={2} className={inputCls} value={f.diagnosis} onChange={set("diagnosis")} />}</Field>
                <Field label="Discharge summary *">{(i) => <textarea id={i} required rows={2} className={inputCls} value={f.summary} onChange={set("summary")} />}</Field>
                <div className="sm:col-span-2"><Field label="Advice *">{(i) => <textarea id={i} required rows={2} className={inputCls} value={f.advice} onChange={set("advice")} />}</Field></div>
                {isAdmin && balance > 0 && <div className="sm:col-span-2"><Field label="Admin override reason (required to discharge with dues)">{(i) => <textarea id={i} rows={2} className={inputCls} value={f.overrideReason} onChange={set("overrideReason")} />}</Field></div>}
                <div className="sm:col-span-2 flex justify-end"><button className={btn.primary} disabled={busy || blocked}>Discharge patient</button></div>
              </form>
            </Card>
          )}
        </div>
      </div>
      {confirm && <Confirm title="Finalise discharge?" confirmText="Confirm discharge" danger={balance > 0} onCancel={() => setConfirm(false)} onConfirm={discharge}
        message={<>This marks <b>{a.patient.fullName}</b> as discharged and releases bed <b>{a.bed.bedNumber}</b>. {balance > 0 ? <b className="text-red-700">Outstanding {inr(balance)} will be written off under Admin override and audited.</b> : "The bill is fully settled."} This cannot be undone.</>} />}
    </>
  );
}
