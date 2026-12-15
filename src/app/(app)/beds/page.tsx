"use client";
import { api, useApi } from "@/lib/client";
import { Badge, btn, Card, ErrorBox, PageHeader, Spinner, useToast } from "@/components/ui";
import { useSession } from "@/components/useSession";

export default function Beds() {
  const me = useSession();
  const toast = useToast();
  const { data, error, loading, reload } = useApi<any[]>("/api/wards");
  const canEdit = me.role === "NURSE" || me.role === "ADMIN";
  async function set(id: string, status: string) {
    try { await api(`/api/beds/${id}`, "PATCH", { status }); toast("ok", `Bed marked ${status.toLowerCase()}`); reload(); }
    catch (e) { toast("err", (e as Error).message); }
  }
  if (loading) return <Spinner />;
  if (error || !data) return <ErrorBox text={error ?? "Failed"} />;
  return (
    <>
      <PageHeader title="Wards & Beds" subtitle="Live bed status. A bed becomes Occupied on admission and is released on discharge." />
      <div className="space-y-4">
        {data.map((w) => (
          <Card key={w.id} title={`${w.name} · ${w.type}`} actions={<span className="text-xs text-slate-600">₹{Number(w.rate).toLocaleString("en-IN")}/day</span>}>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {w.beds.map((b: any) => {
                const pt = b.admissions[0]?.patient;
                return (
                  <div key={b.id} className="rounded-md border border-slate-200 p-3">
                    <div className="flex items-center justify-between"><span className="font-medium">{b.bedNumber}</span><Badge value={b.status} /></div>
                    <p className="mt-1 min-h-5 text-xs text-slate-600">{pt ? `${pt.fullName} (${pt.uhid})` : ""}</p>
                    {canEdit && b.status !== "OCCUPIED" && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {b.status !== "AVAILABLE" && <button className={btn.small} onClick={() => set(b.id, "AVAILABLE")}>Mark available</button>}
                        {b.status !== "CLEANING" && <button className={btn.small} onClick={() => set(b.id, "CLEANING")}>Cleaning</button>}
                        {b.status !== "MAINTENANCE" && <button className={btn.small} onClick={() => set(b.id, "MAINTENANCE")}>Maintenance</button>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
