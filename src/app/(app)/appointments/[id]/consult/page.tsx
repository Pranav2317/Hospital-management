"use client";
import Link from "next/link";
import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ageOf, api, fmtDateTime, useApi } from "@/lib/client";
import { Badge, btn, Card, ErrorBox, Field, inputCls, PageHeader, Spinner, useToast } from "@/components/ui";
import { useSession } from "@/components/useSession";

type Rx = { drug: string; dose: string; duration: string };

export default function Consult({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const me = useSession();
  const toast = useToast();
  const router = useRouter();
  const { data, error, loading } = useApi<any>(`/api/appointments/${id}/consultation`);
  const [f, setF] = useState({ symptoms: "", diagnosis: "", notes: "", advice: "" });
  const [rx, setRx] = useState<Rx[]>([]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const c = data?.consultation;
    if (c) { setF({ symptoms: c.symptoms, diagnosis: c.diagnosis, notes: c.notes, advice: c.advice }); setRx(c.prescription ?? []); }
  }, [data]);
  if (loading) return <Spinner />;
  if (error || !data) return <ErrorBox text={error ?? "Not found"} />;
  const a = data.appointment;
  const readOnly = me.role !== "DOCTOR";
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  async function save(complete: boolean) {
    setBusy(true); setErr("");
    try {
      await api(`/api/appointments/${id}/consultation`, "PUT", { ...f, prescription: rx.filter((r) => r.drug && r.dose), complete });
      toast("ok", complete ? "Consultation saved and visit marked completed" : "Draft saved");
      if (complete) router.push("/appointments");
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <>
      <PageHeader title="Consultation" subtitle={`${a.patient.fullName} · ${a.patient.uhid} · ${ageOf(a.patient.dateOfBirth)} yrs`} actions={<Link href="/appointments" className={btn.secondary}>← Back</Link>} />
      <Card className="mb-4"><div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm"><span>{fmtDateTime(a.dateTime)}</span><span>Reason: <b>{a.reason}</b></span><Badge value={a.status} /></div></Card>
      <form onSubmit={(e) => { e.preventDefault(); save(true); }} className="space-y-4">
        {err && <ErrorBox text={err} />}
        {readOnly && <ErrorBox text="Only the treating doctor can edit this consultation. Viewing only." />}
        <Card title="Clinical notes">
          <fieldset disabled={readOnly} className="grid gap-4 sm:grid-cols-2">
            <Field label="Symptoms *">{(i) => <textarea id={i} required rows={3} className={inputCls} value={f.symptoms} onChange={set("symptoms")} />}</Field>
            <Field label="Diagnosis *">{(i) => <textarea id={i} required rows={3} className={inputCls} value={f.diagnosis} onChange={set("diagnosis")} />}</Field>
            <Field label="Visit notes">{(i) => <textarea id={i} rows={3} className={inputCls} value={f.notes} onChange={set("notes")} />}</Field>
            <Field label="Advice">{(i) => <textarea id={i} rows={3} className={inputCls} value={f.advice} onChange={set("advice")} />}</Field>
          </fieldset>
        </Card>
        <Card title="Prescription" actions={!readOnly && <button type="button" className={btn.small} onClick={() => setRx([...rx, { drug: "", dose: "", duration: "" }])}>+ Add item</button>}>
          {!rx.length && <p className="text-sm text-slate-600">No prescription items.</p>}
          <div className="space-y-2">
            {rx.map((r, i) => (
              <div key={i} className="grid gap-2 sm:grid-cols-[2fr_1fr_1fr_auto]">
                <input aria-label="Drug" placeholder="Drug" disabled={readOnly} className={inputCls} value={r.drug} onChange={(e) => setRx(rx.map((x, j) => j === i ? { ...x, drug: e.target.value } : x))} />
                <input aria-label="Dose" placeholder="Dose" disabled={readOnly} className={inputCls} value={r.dose} onChange={(e) => setRx(rx.map((x, j) => j === i ? { ...x, dose: e.target.value } : x))} />
                <input aria-label="Duration" placeholder="Duration" disabled={readOnly} className={inputCls} value={r.duration} onChange={(e) => setRx(rx.map((x, j) => j === i ? { ...x, duration: e.target.value } : x))} />
                {!readOnly && <button type="button" className={btn.small} aria-label="Remove item" onClick={() => setRx(rx.filter((_, j) => j !== i))}>✕</button>}
              </div>
            ))}
          </div>
        </Card>
        {!readOnly && (
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className={btn.secondary} disabled={busy || !f.symptoms || !f.diagnosis} onClick={() => save(false)}>Save draft</button>
            <button className={btn.primary} disabled={busy || !f.symptoms || !f.diagnosis}>{a.status === "COMPLETED" ? "Update consultation" : "Save & mark visit completed"}</button>
          </div>
        )}
      </form>
    </>
  );
}
