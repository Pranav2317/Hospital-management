"use client";
import Link from "next/link";
import { use } from "react";
import { fmtDate, useApi } from "@/lib/client";
import BillPanel from "@/components/BillPanel";
import { btn, ErrorBox, PageHeader, Spinner } from "@/components/ui";

export default function BillPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: b, error, loading, reload } = useApi<any>(`/api/bills/${id}`);
  if (loading) return <Spinner />;
  if (error || !b) return <ErrorBox text={error ?? "Not found"} />;
  return (
    <>
      <PageHeader title={`Bill — ${b.patient.fullName}`} subtitle={`${b.patient.uhid} · created ${fmtDate(b.createdAt)}`} actions={<>
        <Link href="/billing" className={btn.secondary}>← Back</Link>
        {b.admissionId && <Link href={`/admissions/${b.admissionId}`} className={btn.secondary}>Go to admission</Link>}
      </>} />
      <BillPanel bill={b} onChange={reload} />
    </>
  );
}
