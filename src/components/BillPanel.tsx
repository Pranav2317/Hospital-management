"use client";
import { useState } from "react";
import { api, fmtDateTime, inr, label, useApi } from "@/lib/client";
import { Badge, btn, Card, Confirm, Empty, ErrorBox, Field, inputCls, Spinner, Table, td, useToast } from "./ui";
import { useSession } from "./useSession";

const TYPES = ["CONSULTATION", "ROOM", "PROCEDURE", "LAB", "PHARMACY", "OTHER"];
const MODES = ["CASH", "CARD", "UPI", "INSURANCE", "BANK_TRANSFER"];

/** Itemised bill + payments. `bill` is the server-computed payload (totals come from the API, never the browser). */
export default function BillPanel({ bill, onChange, readOnly }: { bill: any; onChange: () => void; readOnly?: boolean }) {
  const me = useSession();
  const toast = useToast();
  const rates = useApi<any[]>("/api/rates");
  const t = bill.totals;
  const canItems = !readOnly && ["ADMIN", "BILLING", "RECEPTION", "NURSE", "DOCTOR"].includes(me.role);
  const canBill = !readOnly && ["ADMIN", "BILLING"].includes(me.role);
  const canPay = !readOnly && ["ADMIN", "BILLING", "RECEPTION"].includes(me.role);

  const [item, setItem] = useState({ type: "LAB", description: "", quantity: "1", unitPrice: "" });
  const [pay, setPay] = useState({ amount: "", mode: "CASH", reference: "" });
  const [adj, setAdj] = useState({ discount: String(Number(bill.discount)), taxPercent: String(Number(bill.taxPercent)) });
  const [err, setErr] = useState("");
  const [del, setDel] = useState<any>(null);

  async function run(fn: () => Promise<unknown>, ok: string) {
    setErr("");
    try { await fn(); toast("ok", ok); onChange(); } catch (e) { setErr((e as Error).message); toast("err", (e as Error).message); }
  }
  const pickRate = (id: string) => {
    const r = rates.data?.find((x) => x.id === id);
    if (r) setItem({ ...item, type: r.type, description: r.name, unitPrice: String(Number(r.price)) });
  };

  return (
    <Card title="Bill" actions={<Badge value={t.status} />}>
      {err && <div className="mb-3"><ErrorBox text={err} /></div>}
      {!bill.items.length ? <Empty text="No charges yet." /> : (
        <Table head={["Type", "Description", "Qty", "Rate", "Amount", ""]}>
          {bill.items.map((i: any) => (
            <tr key={i.id}><td className={td}>{label(i.type)}</td><td className={td}>{i.description}</td><td className={td}>{i.quantity}</td><td className={td}>{inr(i.unitPrice)}</td><td className={td}>{inr(i.quantity * Number(i.unitPrice))}</td>
              <td className={td}>{canBill && <button className={btn.small} aria-label={`Remove ${i.description}`} onClick={() => setDel(i)}>Remove</button>}</td></tr>
          ))}
        </Table>
      )}

      {canItems && (
        <form className="mt-4 grid gap-2 rounded-md bg-slate-50 p-3 sm:grid-cols-6" onSubmit={(e) => { e.preventDefault(); run(async () => { await api(`/api/bills/${bill.id}/items`, "POST", item); setItem({ ...item, description: "", unitPrice: "", quantity: "1" }); }, "Charge added"); }}>
          <div className="sm:col-span-6"><label className="mb-1 block text-xs font-medium text-slate-700" htmlFor="rate">Quick add from rate card</label>
            <select id="rate" className={inputCls} defaultValue="" onChange={(e) => pickRate(e.target.value)}><option value="">Select a sample rate…</option>{rates.data?.map((r) => <option key={r.id} value={r.id}>{label(r.type)} — {r.name} ({inr(r.price)})</option>)}</select></div>
          <select aria-label="Charge type" className={inputCls} value={item.type} onChange={(e) => setItem({ ...item, type: e.target.value })}>{TYPES.map((x) => <option key={x} value={x}>{label(x)}</option>)}</select>
          <input aria-label="Description" required placeholder="Description" className={`${inputCls} sm:col-span-2`} value={item.description} onChange={(e) => setItem({ ...item, description: e.target.value })} />
          <input aria-label="Quantity" type="number" min={1} required className={inputCls} value={item.quantity} onChange={(e) => setItem({ ...item, quantity: e.target.value })} />
          <input aria-label="Unit price" type="number" min={0} step="0.01" required placeholder="Unit price" className={inputCls} value={item.unitPrice} onChange={(e) => setItem({ ...item, unitPrice: e.target.value })} />
          <button className={btn.primary}>Add charge</button>
        </form>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <dl className="space-y-1.5 text-sm">
          {([["Subtotal", t.subtotal], ["Discount", -t.discount], [`Tax (${Number(bill.taxPercent)}%)`, t.tax]] as [string, number][]).map(([k, v]) => <div key={k} className="flex justify-between"><dt className="text-slate-600">{k}</dt><dd>{inr(v)}</dd></div>)}
          <div className="flex justify-between border-t border-slate-200 pt-1.5 font-semibold"><dt>Grand total</dt><dd>{inr(t.total)}</dd></div>
          <div className="flex justify-between"><dt className="text-slate-600">Paid</dt><dd className="text-emerald-700">{inr(t.paid)}</dd></div>
          <div className="flex justify-between text-base font-semibold"><dt>Outstanding balance</dt><dd className={t.balance > 0 ? "text-red-700" : "text-emerald-700"}>{inr(t.balance)}</dd></div>
        </dl>
        {canBill && (
          <form className="grid grid-cols-2 items-end gap-2 self-start" onSubmit={(e) => { e.preventDefault(); run(() => api(`/api/bills/${bill.id}`, "PATCH", adj), "Discount / tax updated"); }}>
            <Field label="Discount (₹)">{(i) => <input id={i} type="number" min={0} step="0.01" className={inputCls} value={adj.discount} onChange={(e) => setAdj({ ...adj, discount: e.target.value })} />}</Field>
            <Field label="Tax (%)">{(i) => <input id={i} type="number" min={0} max={100} step="0.01" className={inputCls} value={adj.taxPercent} onChange={(e) => setAdj({ ...adj, taxPercent: e.target.value })} />}</Field>
            <button className={`${btn.secondary} col-span-2`}>Apply</button>
          </form>
        )}
      </div>

      <h3 className="mb-2 mt-6 text-sm font-semibold text-slate-800">Payments</h3>
      {!bill.payments.length ? <p className="text-sm text-slate-600">No payments recorded.</p> : (
        <Table head={["Date", "Mode", "Reference", "Amount"]}>{bill.payments.map((p: any) => <tr key={p.id}><td className={td}>{fmtDateTime(p.paidAt)}</td><td className={td}>{label(p.mode)}</td><td className={td}>{p.reference ?? "—"}</td><td className={td}>{inr(p.amount)}</td></tr>)}</Table>
      )}
      {canPay && t.balance > 0 && (
        <form className="mt-3 grid gap-2 rounded-md bg-slate-50 p-3 sm:grid-cols-5" onSubmit={(e) => { e.preventDefault(); run(async () => { await api(`/api/bills/${bill.id}/payments`, "POST", pay); setPay({ amount: "", mode: pay.mode, reference: "" }); }, "Payment recorded"); }}>
          <input aria-label="Payment amount" type="number" min={0.01} step="0.01" max={t.balance} required placeholder="Amount" className={inputCls} value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} />
          <select aria-label="Payment mode" className={inputCls} value={pay.mode} onChange={(e) => setPay({ ...pay, mode: e.target.value })}>{MODES.map((m) => <option key={m} value={m}>{label(m)}</option>)}</select>
          <input aria-label="Reference" placeholder="Reference (optional)" className={`${inputCls} sm:col-span-2`} value={pay.reference} onChange={(e) => setPay({ ...pay, reference: e.target.value })} />
          <div className="flex gap-2"><button className={`${btn.primary} flex-1`}>Record</button><button type="button" className={btn.secondary} onClick={() => setPay({ ...pay, amount: String(t.balance) })}>Full</button></div>
        </form>
      )}
      {del && <Confirm title="Remove charge?" danger confirmText="Remove" message={<>Remove <b>{del.description}</b> from this bill?</>} onCancel={() => setDel(null)} onConfirm={() => { const d = del; setDel(null); run(() => api(`/api/bills/${bill.id}/items/${d.id}`, "DELETE"), "Charge removed"); }} />}
    </Card>
  );
}
