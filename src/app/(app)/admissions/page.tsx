"use client";
import Link from "next/link";
import { useState } from "react";
import { api, fmtDateTime, inr, toLocalInput, useApi } from "@/lib/client";
import { Badge, btn, Card, Empty, ErrorBox, Field, inputCls, Modal, PageHeader, SearchBar, Spinner, Table, td, useDebounced, useToast } from "@/components/ui";
import { useSession } from "@/components/useSession";

function AdmitModal({ onClose, onSaved }: { onClose: () => void; onSaved: (id: string) => void }) {
  const toast = useToast();
  const [pq, setPq] = useState("");
  const dpq = useDebounced(pq);
  const patients = useApi<any[]>(dpq.length >= 2 ? `/api/patients?q=${encodeURIComponent(dpq)}` : null);
  const doctors = useApi<any[]>("/api/doctors");
  const wards = useApi<any[]>("/api/wards");
  const [patientId, setPatientId] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [bedId, setBedId] = useState("");
  const [reason, setReason] = useState("");
  const [at, setAt] = useState(toLocalInput());
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const doc = doctors.data?.find((d) => d.id === doctorId);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!patientId) return setErr("Select a patient from the search results");
    setBusy(true); setErr("");
    try {
      const a = await api("/api/admissions", "POST", { patientId, doctorId, bedId, reason, admissionAt: new Date(at).toISOString() });
      toast("ok", "Patient admitted and bed allocated");
      onSaved(a.id);
    } catch (x) { setErr((x as Error).message); wards.reload(); } finally { setBusy(false); }
  }
  return (
    <Modal title="Admit patient (IPD)" onClose={onClose}>
      <form onSubmit={save} className="space-y-4" noValidate>
        {err && <ErrorBox text={err} />}
        <Field label="Patient *">
          {(i) => (<>
            <input id={i} className={inputCls} value={pq} onChange={(e) => { setPq(e.target.value); setPatientId(""); }} placeholder="Search name / UHID / phone" />
            {!patientId && patients.data && pq.length >= 2 && (
              <ul className="mt-1 max-h-40 overflow-auto rounded-md border border-slate-200">
                {patients.data.length === 0 && <li className="px-3 py-2 text-sm text-slate-600">No match</li>}
                {patients.data.map((p) => <li key={p.id}><button type="button" className="block w-full px-3 py-2 text-left text-sm hover:bg-slate-50" onClick={() => { setPatientId(p.id); setPq(`${p.fullName} (${p.uhid})`); }}>{p.fullName} · {p.uhid}</button></li>)}
              </ul>
            )}
          </>)}
        </Field>
        <Field label="Attending doctor *" hint={doc ? `Department: ${doc.department}` : undefined}>{(i) => <select id={i} required className={inputCls} value={doctorId} onChange={(e) => setDoctorId(e.target.value)}><option value="">Select…</option>{doctors.data?.filter((d) => d.active).map((d) => <option key={d.id} value={d.id}>{d.user.name} — {d.department}</option>)}</select>}</Field>
        <Field label="Bed (available only) *">{(i) => (
          <select id={i} required className={inputCls} value={bedId} onChange={(e) => setBedId(e.target.value)}>
            <option value="">Select bed…</option>
            {wards.data?.map((w) => { const free = w.beds.filter((b: any) => b.status === "AVAILABLE"); return free.length ? <optgroup key={w.id} label={`${w.name} (${inr(w.rate)}/day)`}>{free.map((b: any) => <option key={b.id} value={b.id}>{b.bedNumber}</option>)}</optgroup> : null; })}
          </select>
        )}</Field>
        <Field label="Admission date & time *">{(i) => <input id={i} type="datetime-local" required className={inputCls} value={at} onChange={(e) => setAt(e.target.value)} />}</Field>
        <Field label="Reason for admission *">{(i) => <textarea id={i} required rows={2} className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} />}</Field>
        <div className="flex justify-end gap-2"><button type="button" className={btn.secondary} onClick={onClose}>Cancel</button><button className={btn.primary} disabled={busy || !bedId || !doctorId || !reason}>{busy ? "Admitting…" : "Admit"}</button></div>
      </form>
    </Modal>
  );
}

export default function Admissions() {
  const me = useSession();
  const [status, setStatus] = useState("ADMITTED");
  const [q, setQ] = useState("");
  const dq = useDebounced(q);
  const { data, error, loading, reload } = useApi<any[]>(`/api/admissions?status=${status}&q=${encodeURIComponent(dq)}`);
  const [admit, setAdmit] = useState(false);
  const canAdmit = ["ADMIN", "RECEPTION", "DOCTOR", "NURSE"].includes(me.role);
  return (
    <>
      <PageHeader title="Admissions (IPD)" subtitle="Current inpatients and admission history" actions={canAdmit && <button className={btn.primary} onClick={() => setAdmit(true)}>+ Admit patient</button>} />
      <SearchBar value={q} onChange={setQ} placeholder="Search patient name / UHID…">
        <select aria-label="Filter by status" className={`${inputCls} sm:w-44`} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="ADMITTED">Currently admitted</option><option value="DISCHARGED">Discharged</option><option value="">All</option>
        </select>
      </SearchBar>
      <Card>
        {loading ? <Spinner /> : error ? <ErrorBox text={error} /> : !data?.length ? <Empty text="No admissions found." /> : (
          <Table head={["Patient", "Bed", "Doctor", "Admitted", "Status", "Balance", ""]}>
            {data.map((a) => (
              <tr key={a.id} className="hover:bg-slate-50">
                <td className={td}><span className="font-medium">{a.patient.fullName}</span><div className="font-mono text-xs text-slate-600">{a.patient.uhid}</div></td>
                <td className={td}>{a.bed.ward.name} / {a.bed.bedNumber}</td><td className={td}>{a.doctor.user.name}</td>
                <td className={`${td} whitespace-nowrap`}>{fmtDateTime(a.admissionAt)}</td><td className={td}><Badge value={a.status} /></td>
                <td className={`${td} ${a.balance > 0 ? "font-medium text-red-700" : ""}`}>{inr(a.balance)}</td>
                <td className={td}><Link href={`/admissions/${a.id}`} className={btn.small}>{a.status === "ADMITTED" ? "Manage / bill / discharge" : "View"}</Link></td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {admit && <AdmitModal onClose={() => setAdmit(false)} onSaved={() => { setAdmit(false); reload(); }} />}
    </>
  );
}
