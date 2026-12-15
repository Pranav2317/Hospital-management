"use client";
import Link from "next/link";
import { useState } from "react";
import { fmtDate, inr, useApi } from "@/lib/client";
import { Badge, btn, Card, Empty, ErrorBox, inputCls, PageHeader, SearchBar, Spinner, Table, td, useDebounced } from "@/components/ui";

export default function Billing() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const dq = useDebounced(q);
  const { data, error, loading } = useApi<any[]>(`/api/bills?q=${encodeURIComponent(dq)}&status=${status}`);
  const dues = data?.reduce((s, b) => s + b.totals.balance, 0) ?? 0;
  return (
    <>
      <PageHeader title="Billing & dues" subtitle="Bills, payments and outstanding balances" />
      <SearchBar value={q} onChange={setQ} placeholder="Search patient name / UHID…">
        <select aria-label="Filter by payment status" className={`${inputCls} sm:w-48`} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All payment statuses</option><option value="UNPAID">Unpaid</option><option value="PARTIALLY_PAID">Partially paid</option><option value="PAID">Paid</option>
        </select>
      </SearchBar>
      <Card title={`Outstanding in this view: ${inr(dues)}`}>
        {loading ? <Spinner /> : error ? <ErrorBox text={error} /> : !data?.length ? <Empty text="No bills found." /> : (
          <Table head={["Patient", "Created", "Total", "Paid", "Balance", "Status", ""]}>
            {data.map((b) => (
              <tr key={b.id} className="hover:bg-slate-50">
                <td className={td}><span className="font-medium">{b.patient.fullName}</span><div className="font-mono text-xs text-slate-600">{b.patient.uhid}</div></td>
                <td className={td}>{fmtDate(b.createdAt)}</td><td className={td}>{inr(b.totals.total)}</td><td className={td}>{inr(b.totals.paid)}</td>
                <td className={`${td} ${b.totals.balance > 0 ? "font-medium text-red-700" : ""}`}>{inr(b.totals.balance)}</td><td className={td}><Badge value={b.totals.status} /></td>
                <td className={td}><Link className={btn.small} href={`/billing/${b.id}`}>Open</Link></td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </>
  );
}
