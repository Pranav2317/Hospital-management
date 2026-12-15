// End-to-end API check of the assignment workflow. Usage: BASE_URL=http://localhost:3000 npm run test:e2e
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const PW = process.env.SEED_PASSWORD ?? "Demo@1234";
let fails = 0;

async function login(email: string) {
  const r = await fetch(`${BASE}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password: PW }) });
  if (!r.ok) throw new Error(`login ${email} failed ${r.status}`);
  return r.headers.get("set-cookie")!.split(";")[0];
}
const call = (cookie: string) => async (method: string, path: string, data?: unknown) => {
  const r = await fetch(BASE + path, { method, headers: { "content-type": "application/json", cookie }, body: data ? JSON.stringify(data) : undefined });
  return { status: r.status, body: await r.json().catch(() => ({})) as any };
};
function check(name: string, ok: boolean, extra = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name} ${ok ? "" : extra}`);
  if (!ok) fails++;
}

async function main() {
  const rec = call(await login("reception@hims.demo"));
  const doc = call(await login("doctor@hims.demo"));
  const bill = call(await login("billing@hims.demo"));
  const adm = call(await login("admin@hims.demo"));

  check("unauthenticated API -> 401", (await fetch(`${BASE}/api/patients`)).status === 401);
  check("reception cannot create doctor (403)", (await rec("POST", "/api/doctors", {})).status === 403);
  check("billing cannot create patient (403)", (await bill("POST", "/api/patients", {})).status === 403);

  // 1 register patient
  const bad = await rec("POST", "/api/patients", { fullName: "x" });
  check("invalid patient -> 400", bad.status === 400);
  const p = await rec("POST", "/api/patients", { fullName: "Test Patient", dateOfBirth: "1990-01-01", gender: "MALE", phone: "9000000001", address: "1 Test Road", emergencyName: "Kin", emergencyPhone: "9000000002" });
  check("1 register patient + UHID", p.status === 200 && /^UHID-\d{4}-\d{6}$/.test(p.body.uhid), JSON.stringify(p.body));

  // 2 book appointment, duplicate rejected
  const doctors = (await rec("GET", "/api/doctors")).body;
  const d = doctors[0];
  const slot = new Date(Date.now() + 86400000);
  slot.setHours(10, 0, 0, 0);
  slot.setMinutes(Math.floor(Math.random() * 8) * 15 + 0);
  const a = await rec("POST", "/api/appointments", { patientId: p.body.id, doctorId: d.id, dateTime: slot.toISOString(), reason: "Fever" });
  check("2 book appointment", a.status === 200, JSON.stringify(a.body));
  const dup = await rec("POST", "/api/appointments", { patientId: p.body.id, doctorId: d.id, dateTime: slot.toISOString(), reason: "Fever again" });
  check("2b duplicate slot -> 409", dup.status === 409, JSON.stringify(dup.body));

  // 3 consultation (doctor only sees own appt)
  await rec("PATCH", `/api/appointments/${a.body.id}`, { status: "CHECKED_IN" });
  const other = call(await login("doctor2@hims.demo"));
  check("other doctor blocked from consultation (403)", (await other("PUT", `/api/appointments/${a.body.id}/consultation`, { symptoms: "ab", diagnosis: "ab" })).status === 403);
  const c = await doc("PUT", `/api/appointments/${a.body.id}/consultation`, { symptoms: "Fever, cough", diagnosis: "Viral infection", notes: "Rest", advice: "Fluids", prescription: [{ drug: "Paracetamol", dose: "500mg", duration: "3 days" }], complete: true });
  check("3 consultation saved", c.status === 200, JSON.stringify(c.body));
  const list = await rec("GET", `/api/appointments?q=${p.body.uhid}`);
  check("3b appointment COMPLETED", list.body[0]?.status === "COMPLETED");

  // 4/5 admit + bed allocation
  const wards = (await rec("GET", "/api/wards")).body;
  const beds = wards.flatMap((w: any) => w.beds).filter((b: any) => b.status === "AVAILABLE");
  const bed = beds[0];
  const ad = await rec("POST", "/api/admissions", { patientId: p.body.id, doctorId: d.id, bedId: bed.id, reason: "Observation" });
  check("4 admit patient", ad.status === 200, JSON.stringify(ad.body));
  const p2 = await rec("POST", "/api/patients", { fullName: "Second Patient", dateOfBirth: "1991-02-02", gender: "FEMALE", phone: "9000000003", address: "2 Test Road", emergencyName: "Kin", emergencyPhone: "9000000004" });
  const clash = await rec("POST", "/api/admissions", { patientId: p2.body.id, doctorId: d.id, bedId: bed.id, reason: "Observation" });
  check("5 occupied bed cannot be re-allocated (409)", clash.status === 409, JSON.stringify(clash.body));
  const race = await Promise.all([1, 2].map(() => rec("POST", "/api/admissions", { patientId: p2.body.id, doctorId: d.id, bedId: beds[1].id, reason: "Race" })));
  check("5b concurrent claims: exactly one wins", race.filter((r) => r.status === 200).length === 1, race.map((r) => r.status).join(","));
  const w2 = (await rec("GET", "/api/wards")).body.flatMap((w: any) => w.beds);
  check("5c bed is OCCUPIED", w2.find((b: any) => b.id === bed.id).status === "OCCUPIED");

  // 6 bill items
  const full = await rec("GET", `/api/admissions/${ad.body.id}`);
  const billId = full.body.bill.id;
  const add = await bill("POST", `/api/bills/${billId}/items`, { type: "LAB", description: "CBC", quantity: 2, unitPrice: 350 });
  const t = add.body.totals;
  const room = add.body.items.find((i: any) => i.type === "ROOM");
  const sub = room.quantity * Number(room.unitPrice) + 700;
  check("6 totals correct", Math.abs(t.subtotal - sub) < 0.01 && Math.abs(t.total - sub * 1.05) < 0.01 && t.balance === t.total && t.status === "UNPAID", JSON.stringify(t));

  // 7 discharge blocked, partial payment, override audited, settle
  const dis = { diagnosis: "Viral infection", summary: "Recovered well", advice: "Rest", followUp: "1 week" };
  const blocked = await rec("POST", `/api/admissions/${ad.body.id}/discharge`, dis);
  check("7 discharge blocked with dues (409)", blocked.status === 409, JSON.stringify(blocked.body));
  const nonAdminOverride = await rec("POST", `/api/admissions/${ad.body.id}/discharge`, { ...dis, overrideReason: "please let me" });
  check("7b non-admin override refused (409)", nonAdminOverride.status === 409);
  const over = await bill("POST", `/api/bills/${billId}/payments`, { amount: t.total + 1, mode: "CASH" });
  check("7c overpayment rejected (400)", over.status === 400);
  const part = await bill("POST", `/api/bills/${billId}/payments`, { amount: 100, mode: "UPI", reference: "TXN1" });
  check("7d partial payment status", part.body.totals.status === "PARTIALLY_PAID", JSON.stringify(part.body.totals));
  const settle = await bill("POST", `/api/bills/${billId}/payments`, { amount: part.body.totals.balance, mode: "CARD" });
  check("7e settled -> PAID, balance 0", settle.body.totals.status === "PAID" && settle.body.totals.balance === 0);

  // 8 discharge + bed release
  const ok = await rec("POST", `/api/admissions/${ad.body.id}/discharge`, dis);
  check("8 discharge succeeds", ok.status === 200, JSON.stringify(ok.body));
  const after = (await rec("GET", "/api/wards")).body.flatMap((w: any) => w.beds);
  check("8b bed Available again", after.find((b: any) => b.id === bed.id).status === "AVAILABLE");
  const prof = await rec("GET", `/api/patients/${p.body.id}`);
  check("8c admission DISCHARGED in profile history", prof.body.admissions[0].status === "DISCHARGED" && prof.body.appointments.length === 1);

  // Admin override path (audited)
  const p3 = await rec("POST", "/api/patients", { fullName: "Third Patient", dateOfBirth: "1988-03-03", gender: "OTHER", phone: "9000000005", address: "3 Test Road", emergencyName: "Kin", emergencyPhone: "9000000006" });
  const ad2 = (await rec("POST", "/api/admissions", { patientId: p3.body.id, doctorId: d.id, bedId: beds[2].id, reason: "x-ray follow" }));
  if (ad2.status === 200) {
    const noOv = await adm("POST", `/api/admissions/${ad2.body.id}/discharge`, dis);
    check("9 admin without reason blocked (409)", noOv.status === 409);
    const withOv = await adm("POST", `/api/admissions/${ad2.body.id}/discharge`, { ...dis, overrideReason: "Family hardship, approved by CFO" });
    check("9b admin override succeeds", withOv.status === 200 && withOv.body.finalStatus === "DISCHARGED_WITH_DUES_OVERRIDE", JSON.stringify(withOv.body));
  } else check("9 setup admission for override", false, JSON.stringify(ad2.body));

  const dash = await rec("GET", "/api/dashboard");
  check("dashboard cards", typeof dash.body.totalPatients === "number" && dash.body.beds.available >= 0);
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASSED");
  process.exit(fails ? 1 : 0);
}
main();
