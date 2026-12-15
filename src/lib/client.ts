"use client";
import { useCallback, useEffect, useState } from "react";

export class ApiFail extends Error {
  constructor(public status: number, message: string, public fields?: Record<string, string[]>) {
    super(message);
  }
}

export async function api<T = any>(path: string, method = "GET", data?: unknown): Promise<T> {
  const r = await fetch(path, { method, headers: data ? { "content-type": "application/json" } : undefined, body: data ? JSON.stringify(data) : undefined });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && typeof window !== "undefined") window.location.href = "/login";
  if (!r.ok) throw new ApiFail(r.status, j.error ?? "Request failed", j.fields);
  return j as T;
}

/** Loads data on mount and whenever `path` changes; `reload` refetches. */
export function useApi<T = any>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    if (!path) return;
    try {
      setError(null);
      setData(await api<T>(path));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [path]);
  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);
  return { data, error, loading, reload: load };
}

export const inr = (n: number | string) => "₹" + Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const fmtDateTime = (d: string | Date) => new Date(d).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
export const fmtDate = (d: string | Date) => new Date(d).toLocaleDateString("en-IN", { dateStyle: "medium" });
export const ageOf = (dob: string) => Math.floor((Date.now() - new Date(dob).getTime()) / 31557600000);
export const label = (s: string) => s.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
/** Value for <input type="datetime-local"> in local time. */
export const toLocalInput = (d = new Date()) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
