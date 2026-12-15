"use client";
import Link from "next/link";
import { useState } from "react";
import { ageOf, api, ApiFail, fmtDate, label, useApi } from "@/lib/client";
import { btn, Empty, ErrorBox, Field, inputCls, Modal, PageHeader, SearchBar, Spinner, Table, td, useDebounced, useToast, Card } from "@/components/ui";
import { useSession } from "@/components/useSession";

export type PatientForm = { fullName: string; dateOfBirth: string; gender: string; phone: string; address: string; emergencyName: string; emergencyPhone: string };
const blank: PatientForm = { fullName: "", dateOfBirth: "", gender: "MALE", phone: "", address: "", emergencyName: "", emergencyPhone: "" };

export function PatientFormModal({ initial, id, onClose, onSaved }: { initial?: PatientForm; id?: string; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [f, setF] = useState<PatientForm>(initial ?? blank);
  const [errs, setErrs] = useState<Record<string, string[]>>({});
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof PatientForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(""); setErrs({});
    try {
      const p = await api(id ? `/api/patients/${id}` : "/api/patients", id ? "PUT" : "POST", f);
      toast("ok", id ? "Patient updated" : `Patient registered — UHID ${p.uhid}`);
      onSaved();
    } catch (x) {
      if (x instanceof ApiFail && x.fields) setErrs(x.fields);
      setErr((x as Error).message);
    } finally { setBusy(false); }
  }
  const fe = (k: string) => errs[k]?.[0];
  return (
    <Modal title={id ? "Edit patient" : "Register patient"} onClose={onClose} wide>
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2" noValidate>
        {err && <div className="sm:col-span-2"><ErrorBox text={err} /></div>}
        <div className="sm:col-span-2"><Field label="Full name *" error={fe("fullName")}>{(i) => <input id={i} className={inputCls} value={f.fullName} onChange={set("fullName")} required />}</Field></div>
        <Field label="Date of birth *" error={fe("dateOfBirth")}>{(i) => <input id={i} type="date" max={new Date().toISOString().slice(0, 10)} className={inputCls} value={f.dateOfBirth} onChange={set("dateOfBirth")} required />}</Field>
        <Field label="Gender *" error={fe("gender")}>{(i) => <select id={i} className={inputCls} value={f.gender} onChange={set("gender")}><option value="MALE">Male</option><option value="FEMALE">Female</option><option value="OTHER">Other</option></select>}</Field>
        <Field label="Phone *" error={fe("phone")}>{(i) => <input id={i} type="tel" className={inputCls} value={f.phone} onChange={set("phone")} required />}</Field>
        <div className="sm:col-span-2"><Field label="Address *" error={fe("address")}>{(i) => <textarea id={i} rows={2} className={inputCls} value={f.address} onChange={set("address")} required />}</Field></div>
        <Field label="Emergency contact name *" error={fe("emergencyName")}>{(i) => <input id={i} className={inputCls} value={f.emergencyName} onChange={set("emergencyName")} required />}</Field>
        <Field label="Emergency contact phone *" error={fe("emergencyPhone")}>{(i) => <input id={i} type="tel" className={inputCls} value={f.emergencyPhone} onChange={set("emergencyPhone")} required />}</Field>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <button type="button" className={btn.secondary} onClick={onClose}>Cancel</button>
          <button className={btn.primary} disabled={busy}>{busy ? "Saving…" : "Save"}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function Patients() {
  const me = useSession();
  const [q, setQ] = useState("");
  const dq = useDebounced(q);
  const { data, error, loading, reload } = useApi<any[]>(`/api/patients?q=${encodeURIComponent(dq)}`);
  const [adding, setAdding] = useState(false);
  const canAdd = me.role === "RECEPTION" || me.role === "ADMIN";
  return (
    <>
      <PageHeader title="Patients" subtitle="Search by name, UHID or phone" actions={canAdd && <button className={btn.primary} onClick={() => setAdding(true)}>+ Register patient</button>} />
      <SearchBar value={q} onChange={setQ} placeholder="Search name, UHID or phone…" />
      <Card>
        {loading ? <Spinner /> : error ? <ErrorBox text={error} /> : !data?.length ? <Empty text="No patients found." /> : (
          <Table head={["UHID", "Name", "Age / Gender", "Phone", "Registered", ""]}>
            {data.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50">
                <td className={`${td} font-mono text-xs`}>{p.uhid}</td>
                <td className={`${td} font-medium`}>{p.fullName}</td>
                <td className={td}>{ageOf(p.dateOfBirth)} · {label(p.gender)}</td>
                <td className={td}>{p.phone}</td>
                <td className={td}>{fmtDate(p.createdAt)}</td>
                <td className={td}><Link href={`/patients/${p.id}`} className={btn.small}>Open profile</Link></td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {adding && <PatientFormModal onClose={() => setAdding(false)} onSaved={() => { setAdding(false); reload(); }} />}
    </>
  );
}
