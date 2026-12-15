import { PrismaClient, type Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();
const PASSWORD = process.env.SEED_PASSWORD ?? "Demo@1234";

async function user(name: string, email: string, role: Role) {
  const passwordHash = await bcrypt.hash(PASSWORD, 10);
  return db.user.upsert({ where: { email }, update: {}, create: { name, email, role, passwordHash } });
}

async function main() {
  await user("Asha Admin", "admin@hims.demo", "ADMIN");
  await user("Rhea Reception", "reception@hims.demo", "RECEPTION");
  await user("Nina Nurse", "nurse@hims.demo", "NURSE");
  await user("Bala Billing", "billing@hims.demo", "BILLING");

  const doctors = [
    ["Dr. Arjun Mehta", "doctor@hims.demo", "General Medicine", "Internal Medicine", 500],
    ["Dr. Priya Nair", "doctor2@hims.demo", "Cardiology", "Cardiologist", 800],
    ["Dr. Sameer Rao", "doctor3@hims.demo", "Orthopedics", "Orthopedic Surgeon", 700],
  ] as const;
  for (const [name, email, department, speciality, fee] of doctors) {
    const u = await user(name, email, "DOCTOR");
    await db.doctor.upsert({
      where: { userId: u.id },
      update: {},
      create: { userId: u.id, department, speciality, consultFee: fee, availability: "Mon-Sat 09:00-17:00", slotMinutes: 15 },
    });
  }

  const wards = [
    { name: "General Ward", type: "General", rate: 1500, beds: ["G-01", "G-02", "G-03", "G-04", "G-05", "G-06"] },
    { name: "Private Room", type: "Private", rate: 4000, beds: ["P-01", "P-02", "P-03", "P-04"] },
    { name: "ICU", type: "ICU", rate: 9000, beds: ["ICU-1", "ICU-2", "ICU-3"] },
  ];
  for (const w of wards) {
    const ward = await db.ward.upsert({ where: { name: w.name }, update: {}, create: { name: w.name, type: w.type, rate: w.rate } });
    for (const bedNumber of w.beds)
      await db.bed.upsert({ where: { wardId_bedNumber: { wardId: ward.id, bedNumber } }, update: {}, create: { wardId: ward.id, bedNumber } });
  }
  // Sample out-of-service beds so every status is visible.
  await db.bed.updateMany({ where: { bedNumber: "G-06" }, data: { status: "MAINTENANCE" } });
  await db.bed.updateMany({ where: { bedNumber: "P-04" }, data: { status: "CLEANING" } });

  const rates = [
    ["CONSULTATION", "OPD Consultation", 500], ["PROCEDURE", "Dressing / Minor Procedure", 750],
    ["PROCEDURE", "ECG", 400], ["LAB", "Complete Blood Count", 350], ["LAB", "X-Ray Chest", 600],
    ["PHARMACY", "Medicines (standard pack)", 1200], ["OTHER", "Nursing Charges (per day)", 500],
  ] as const;
  for (const [type, name, price] of rates) await db.rateCard.upsert({ where: { name }, update: { price }, create: { type, name, price } });

  // Demo patients (fictional)
  if ((await db.patient.count()) === 0) {
    const year = new Date().getFullYear();
    const people = [
      ["Ravi Kumar", "1985-04-12", "MALE", "9876500001"], ["Sunita Sharma", "1992-09-03", "FEMALE", "9876500002"],
      ["Imran Khan", "1978-01-25", "MALE", "9876500003"], ["Lakshmi Iyer", "2001-11-30", "FEMALE", "9876500004"],
    ] as const;
    let i = 0;
    for (const [fullName, dob, gender, phone] of people) {
      i++;
      await db.patient.create({
        data: { uhid: `UHID-${year}-${String(i).padStart(6, "0")}`, fullName, dateOfBirth: new Date(dob), gender, phone, address: "12 Demo Street, Sample City", emergencyName: "Demo Contact", emergencyPhone: "9876599999" },
      });
    }
    await db.counter.upsert({ where: { key: `uhid-${year}` }, update: { value: i }, create: { key: `uhid-${year}`, value: i } });
  }
  console.log("Seed complete. Demo password for all users:", PASSWORD);
}

main().finally(() => db.$disconnect());
