"use client";
import Link from "next/link";
import { useState } from "react";
import { api, fmtDateTime, toLocalInput, useApi } from "@/lib/client";
import { Badge, btn, Card, Confirm, Empty, ErrorBox, Field, inputCls, Modal, PageHeader, SearchBar, Spinner, Table, td, useDebounced, useToast } from "@/components/ui";
import { useSession } from "@/components/useSession";

function BookModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [pq, setPq] = useState("");
  const dpq = useDebounced(pq);
  const patients = useApi<any[]>(dpq.length >= 2 ? `/api/patients?q=${encodeURIComponent(dpq)}` : null);
  const doctors = useApi<any[]>("/api/doctors");
  const [patientId, setPatientId] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [dt, setDt] = useState(toLocalInput(new Date(Date.now() + 3600000)).slice(0, 14) + "00");
  const [reason, setReason] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const doc = doctors.data?.find((d) => d.id === doctorId);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!patientId) return setErr("Select a patient from the search results");
    setBusy(true); setErr("");
    try {
      await api("/api/appointments", "POST", { patientId, doctorId, dateTime: new Date(dt).toISOString(), reason });
      toast("ok", "Appointment booked");
      onSaved();
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }
  return (
    <Modal title="Book appointment" onClose={onClose}>
      <form onSubmit={save} className="space-y-4" noValidate>
        {err && <ErrorBox text={err} />}
        <Field label="Patient (search name / UHID / phone) *">
          {(i) => (<>
            <input id={i} className={inputCls} value={pq} onChange={(e) => { setPq(e.target.value); setPatientId(""); }} placeholder="Type at least 2 characters" />
            {!patientId && patients.data && pq.length >= 2 && (
              <ul className="mt-1 max-h-40 overflow-auto rounded-md border border-slate-200">
                {patients.data.length === 0 && <li className="px-3 py-2 text-sm text-slate-600">No match</li>}
                {patients.data.map((p) => <li key={p.id}><button type="button" className="block w-full px-3 py-2 text-left text-sm hover:bg-slate-50" onClick={() => { setPatientId(p.id); setPq(`${p.fullName} (${p.uhid})`); }}>{p.fullName} · {p.uhid}</button></li>)}
              </ul>
            )}
          </>)}
        </Field>
        <Field label="Doctor *">{(i) => <select id={i} required className={inputCls} value={doctorId} onChange={(e) => setDoctorId(e.target.value)}><option value="">Select doctor…</option>{doctors.data?.filter((d) => d.active).map((d) => <option key={d.id} value={d.id}>{d.user.name} — {d.department}</option>)}</select>}</Field>
        <Field label="Date & time *" hint={doc ? `${doc.availability}. Slots every ${doc.slotMinutes} min.` : undefined}>{(i) => <input id={i} type="datetime-local" step={(doc?.slotMinutes ?? 15) * 60} required className={inputCls} value={dt} onChange={(e) => setDt(e.target.value)} />}</Field>
        <Field label="Reason for visit *">{(i) => <input id={i} required className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} />}</Field>
        <div className="flex justify-end gap-2"><button type="button" className={btn.secondary} onClick={onClose}>Cancel</button><button className={btn.primary} disabled={busy || !doctorId || !reason}>{busy ? "Booking…" : "Book"}</button></div>
      </form>
    </Modal>
  );
}

export default function Appointments() {
  const me = useSession();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [date, setDate] = useState("");
  const dq = useDebounced(q);
  const { data, error, loading, reload } = useApi<any[]>(`/api/appointments?q=${encodeURIComponent(dq)}&status=${status}&date=${date}`);
  const [book, setBook] = useState(false);
  const [cancel, setCancel] = useState<any>(null);
  const canBook = me.role === "RECEPTION" || me.role === "ADMIN";

  async function setSt(id: string, st: string) {
    try { await api(`/api/appointments/${id}`, "PATCH", { status: st }); toast("ok", `Marked ${st.replace("_", " ").toLowerCase()}`); reload(); }
    catch (e) { toast("err", (e as Error).message); }
  }
  return (
    <>
      <PageHeader title={me.role === "DOCTOR" ? "My appointments" : "Appointments"} subtitle="OPD bookings and visit status" actions={canBook && <button className={btn.primary} onClick={() => setBook(true)}>+ Book appointment</button>} />
      <SearchBar value={q} onChange={setQ} placeholder="Search patient name / UHID…">
        <select aria-label="Filter by status" className={`${inputCls} sm:w-44`} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>{["BOOKED", "CONFIRMED", "CHECKED_IN", "COMPLETED", "CANCELLED"].map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
        </select>
        <input aria-label="Filter by date" type="date" className={`${inputCls} sm:w-44`} value={date} onChange={(e) => setDate(e.target.value)} />
      </SearchBar>
      <Card>
        {loading ? <Spinner /> : error ? <ErrorBox text={error} /> : !data?.length ? <Empty text="No appointments match." /> : (
          <Table head={["Date & time", "Patient", "Doctor", "Reason", "Status", "Actions"]}>
            {data.map((a) => (
              <tr key={a.id} className="hover:bg-slate-50">
                <td className={`${td} whitespace-nowrap`}>{fmtDateTime(a.dateTime)}</td>
                <td className={td}><Link className="font-medium text-teal-800 hover:underline" href={`/patients/${a.patient.id}`}>{a.patient.fullName}</Link><div className="font-mono text-xs text-slate-600">{a.patient.uhid}</div></td>
                <td className={td}>{a.doctor.user.name}<div className="text-xs text-slate-600">{a.department}</div></td>
                <td className={td}>{a.reason}</td>
                <td className={td}><Badge value={a.status} /></td>
                <td className={td}>
                  <div className="flex flex-wrap gap-1.5">
                    {canBook && a.status === "BOOKED" && <button className={btn.small} onClick={() => setSt(a.id, "CONFIRMED")}>Confirm</button>}
                    {canBook && ["BOOKED", "CONFIRMED"].includes(a.status) && <button className={btn.small} onClick={() => setSt(a.id, "CHECKED_IN")}>Check in</button>}
                    {canBook && ["BOOKED", "CONFIRMED", "CHECKED_IN"].includes(a.status) && <button className={btn.small} onClick={() => setCancel(a)}>Cancel</button>}
                    {(me.role === "DOCTOR" || me.role === "ADMIN") && a.status !== "CANCELLED" && <Link className={btn.small} href={`/appointments/${a.id}/consult`}>{a.status === "COMPLETED" ? "View consultation" : "Open consultation"}</Link>}
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {book && <BookModal onClose={() => setBook(false)} onSaved={() => { setBook(false); reload(); }} />}
      {cancel && <Confirm title="Cancel appointment?" danger confirmText="Cancel appointment" message={<>Cancel the appointment for <b>{cancel.patient.fullName}</b> on {fmtDateTime(cancel.dateTime)}? The slot will be freed.</>} onCancel={() => setCancel(null)} onConfirm={() => { setSt(cancel.id, "CANCELLED"); setCancel(null); }} />}
    </>
  );
}
