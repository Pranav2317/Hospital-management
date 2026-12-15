"use client";
import { useEffect, useState } from "react";

type S = { id: string; name: string; email: string; role: "ADMIN" | "RECEPTION" | "DOCTOR" | "NURSE" | "BILLING" };
/** Role used only to show/hide buttons. The API enforces permissions regardless. */
export function useSession(): S {
  const [s, setS] = useState<S>({ id: "", name: "", email: "", role: "NURSE" });
  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((j) => j.role && setS(j));
  }, []);
  return s;
}
