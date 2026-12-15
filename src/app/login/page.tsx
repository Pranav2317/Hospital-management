"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { btn, ErrorBox, Field, inputCls } from "@/components/ui";

const DEMO = [
  ["Admin", "admin@hims.demo"], ["Reception", "reception@hims.demo"], ["Doctor", "doctor@hims.demo"],
  ["Nurse", "nurse@hims.demo"], ["Billing", "billing@hims.demo"],
];

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/auth/login", "POST", { email, password });
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-lg sm:p-8">
        <div className="mb-6 text-center">
          <div className="text-3xl">🏥</div>
          <h1 className="mt-2 text-xl font-semibold text-slate-900">HIMS Sign in</h1>
          <p className="text-sm text-slate-600">Hospital Information Management System</p>
        </div>
        <form onSubmit={submit} className="space-y-4" noValidate>
          {error && <ErrorBox text={error} />}
          <Field label="Email">{(id) => <input id={id} type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />}</Field>
          <Field label="Password">{(id) => <input id={id} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} />}</Field>
          <button disabled={busy || !email || !password} className={`${btn.primary} w-full`}>{busy ? "Signing in…" : "Sign in"}</button>
        </form>
        <div className="mt-6 rounded-md bg-slate-50 p-3 text-xs text-slate-700">
          <p className="mb-2 font-medium">Demo accounts (password <code className="rounded bg-slate-200 px-1">Demo@1234</code>) — click to fill:</p>
          <div className="flex flex-wrap gap-1.5">
            {DEMO.map(([r, em]) => (
              <button key={em} type="button" onClick={() => { setEmail(em); setPassword("Demo@1234"); }} className={btn.small}>{r}</button>
            ))}
          </div>
          <p className="mt-2 text-slate-500">Demo data only. Not for real patient information.</p>
        </div>
      </div>
    </div>
  );
}
