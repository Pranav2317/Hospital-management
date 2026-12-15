"use client";
import { useState } from "react";
import { api, ApiFail, inr, useApi } from "@/lib/client";
import { Badge, btn, Card, Empty, ErrorBox, Field, inputCls, Modal, PageHeader, Spinner, Table, td, useToast } from "@/components/ui";
import { useSession } from "@/components/useSession";

function DoctorModal({ doc, onClose, onSaved }: { doc?: any; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ name: "", email: "", password: "", department: doc?.department ?? "", speciality: doc?.speciality ?? "", availability: doc?.availability ?? "Mon-Sat 09:00-17:00", slotMinutes: doc?.slotMinutes ?? 15, consultFee: Number(doc?.consultFee ?? 500), active: doc?.active ?? true });
  const [err, setErr] = useState("");
  const [fields, setFields] = useState<Record<string, string[]>>({});
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  async function save(e: React.FormEvent) {
    e.preventDefault(); setErr(""); setFields({});
    try {
      if (doc) { const { name, email, password, ...rest } = f; await api(`/api/doctors/${doc.id}`, "PUT", rest); }
      else await api("/api/doctors", "POST", f);
      toast("ok", "Doctor saved"); onSaved();
    } catch (x) { if (x instanceof ApiFail && x.fields) setFields(x.fields); setErr((x as Error).message); }
  }
  const fe = (k: string) => fields[k]?.[0];
  return (
    <Modal title={doc ? `Edit ${doc.user.name}` : "Add doctor"} onClose={onClose}>
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2" noValidate>
        {err && <div className="sm:col-span-2"><ErrorBox text={err} /></div>}
        {!doc && <>
          <Field label="Name *" error={fe("name")}>{(i) => <input id={i} className={inputCls} value={f.name} onChange={set("name")} required />}</Field>
          <Field label="Login email *" error={fe("email")}>{(i) => <input id={i} type="email" className={inputCls} value={f.email} onChange={set("email")} required />}</Field>
          <div className="sm:col-span-2"><Field label="Initial password * (min 8)" error={fe("password")}>{(i) => <input id={i} type="password" className={inputCls} value={f.password} onChange={set("password")} required />}</Field></div>
        </>}
        <Field label="Department *" error={fe("department")}>{(i) => <input id={i} className={inputCls} value={f.department} onChange={set("department")} required />}</Field>
        <Field label="Speciality *" error={fe("speciality")}>{(i) => <input id={i} className={inputCls} value={f.speciality} onChange={set("speciality")} required />}</Field>
        <div className="sm:col-span-2"><Field label="Availability *" error={fe("availability")}>{(i) => <input id={i} className={inputCls} value={f.availability} onChange={set("availability")} required />}</Field></div>
        <Field label="Slot (minutes)" error={fe("slotMinutes")}>{(i) => <input id={i} type="number" className={inputCls} value={f.slotMinutes} onChange={set("slotMinutes")} />}</Field>
        <Field label="Consultation fee (₹)" error={fe("consultFee")}>{(i) => <input id={i} type="number" className={inputCls} value={f.consultFee} onChange={set("consultFee")} />}</Field>
        {doc && <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={f.active} onChange={set("active")} /> Active (bookable)</label>}
        <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className={btn.secondary} onClick={onClose}>Cancel</button><button className={btn.primary}>Save</button></div>
      </form>
    </Modal>
  );
}

export default function Doctors() {
  const me = useSession();
  const { data, error, loading, reload } = useApi<any[]>("/api/doctors");
  const [modal, setModal] = useState<any>(null);
  const admin = me.role === "ADMIN";
  return (
    <>
      <PageHeader title="Doctors" subtitle="Departments, specialities and availability" actions={admin && <button className={btn.primary} onClick={() => setModal({})}>+ Add doctor</button>} />
      <Card>
        {loading ? <Spinner /> : error ? <ErrorBox text={error} /> : !data?.length ? <Empty text="No doctors." /> : (
          <Table head={["Name", "Department", "Speciality", "Availability", "Fee", "Status", ""]}>
            {data.map((d) => (
              <tr key={d.id}><td className={`${td} font-medium`}>{d.user.name}</td><td className={td}>{d.department}</td><td className={td}>{d.speciality}</td><td className={td}>{d.availability} · {d.slotMinutes} min</td><td className={td}>{inr(d.consultFee)}</td>
                <td className={td}><Badge value={d.active ? "AVAILABLE" : "MAINTENANCE"} /></td>
                <td className={td}>{admin && <button className={btn.small} onClick={() => setModal(d)}>Edit</button>}</td></tr>
            ))}
          </Table>
        )}
      </Card>
      {modal && <DoctorModal doc={modal.id ? modal : undefined} onClose={() => setModal(null)} onSaved={() => { setModal(null); reload(); }} />}
    </>
  );
}
