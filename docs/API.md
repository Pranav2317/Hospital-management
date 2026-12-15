# API reference

All endpoints (except login) require the session cookie set by `POST /api/auth/login`. Errors return `{ "error": "message" }` (validation errors add `fields`). Statuses: 400 validation, 401 unauthenticated, 403 forbidden, 404 missing, 409 business-rule conflict. Admin is permitted on every endpoint.

| Method & path | Roles | Purpose |
|---|---|---|
| POST `/api/auth/login` | public | `{email,password}` → sets cookie |
| POST `/api/auth/logout` | any | clears cookie |
| GET `/api/auth/me` | any | current user |
| GET `/api/dashboard` | any | summary cards |
| GET `/api/patients?q=` | any | search name/UHID/phone |
| POST `/api/patients` | Reception | register (generates UHID) |
| GET / PUT `/api/patients/:id` | any / Reception | profile with appointments, admissions, bills / update |
| GET `/api/doctors` | any | list doctors |
| POST `/api/doctors` · PUT `/api/doctors/:id` | Admin | create (with login) / update |
| GET `/api/appointments?q=&status=&date=&doctorId=` | any (doctor sees own) | list |
| POST `/api/appointments` | Reception | book; 409 on duplicate slot |
| PATCH `/api/appointments/:id` | Reception | `{status: CONFIRMED|CHECKED_IN|CANCELLED}` |
| GET / PUT `/api/appointments/:id/consultation` | Doctor(own) · Nurse/Reception read | notes, diagnosis, prescription; `complete:true` marks visit COMPLETED |
| GET `/api/wards` | any | wards with beds and current patient |
| PATCH `/api/beds/:id` | Nurse | `{status: AVAILABLE|CLEANING|MAINTENANCE}` (not while occupied) |
| GET `/api/admissions?status=&q=` | any | inpatients / history with balance |
| POST `/api/admissions` | Reception, Doctor, Nurse | admit + allocate bed; 409 if bed taken or patient already admitted |
| GET `/api/admissions/:id` | any | detail with live bill |
| POST `/api/admissions/:id/discharge` | Doctor, Reception, Nurse, Billing, Admin | blocked with dues; Admin `overrideReason` is audited |
| GET `/api/bills?q=&status=` | Billing, Reception | bills with totals |
| GET / PATCH `/api/bills/:id` | Billing… / Billing | bill detail / `{discount,taxPercent}` |
| POST `/api/bills/:id/items` · DELETE `/api/bills/:id/items/:itemId` | Billing, Reception, Nurse, Doctor / Billing | charge lines |
| POST `/api/bills/:id/payments` | Billing, Reception | `{amount,mode,reference}`; cannot exceed balance |
| GET `/api/rates` | any | configurable sample rate card |
