<div align="center">

<img src="./public/logo.svg" alt="AlimaCare logo" width="96" />

# AlimaCare Patient

**Adaptive patient intake, queue tickets, and live queue status.**

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E?logo=supabase&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-blue)

</div>

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Scripts](#scripts)
- [Database](#database)
- [Project Structure](#project-structure)
- [Deployment](#deployment)
- [License](#license)

## Overview

AlimaCare Patient is a web app that guides patients through an adaptive intake flow, issues a queue ticket, and shows their live position in the queue. It also includes doctor and admin areas.

## Features

- **Adaptive intake router:** for self or guardian, across consultation, diagnostic, and emergency visits
- **Ticket generation:** numbered OPD, LAB, and ER tickets
- **Live queue status:** real-time position and status updates
- **QR codes:** quick ticket access and check-in
- **Push notifications:** web push alerts through a service worker
- **Installable PWA:** web manifest and app icons

## Tech Stack

| Layer     | Technology                                                  |
| --------- | ----------------------------------------------------------- |
| Framework | [Next.js](https://nextjs.org) 16 (App Router), React 19     |
| Language  | TypeScript                                                  |
| Styling   | Tailwind CSS 4, `lucide-react` icons                        |
| Backend   | [Supabase](https://supabase.com) (PostgreSQL) via `@supabase/ssr` |
| Extras    | `web-push`, `qrcode`                                        |

## Getting Started

### Prerequisites

- Node.js 20 or later
- A Supabase project

### Installation

```bash
git clone https://github.com/vertex-prod/alimacare-patient.git
cd alimacare-patient
npm install
```

Create a `.env.local` file (see [Environment Variables](#environment-variables)), set up the [database](#database), then start the dev server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Environment Variables

Create `.env.local` in the project root:

| Variable                         | Scope  | Description                           |
| -------------------------------- | ------ | ------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`       | Public | Supabase project URL                  |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`  | Public | Supabase anon (publishable) key       |
| `SUPABASE_SERVICE_ROLE_KEY`      | Server | Supabase service role key             |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`   | Public | VAPID public key for web push         |
| `VAPID_PRIVATE_KEY`              | Server | VAPID private key for web push        |
| `VAPID_SUBJECT`                  | Server | VAPID contact (`mailto:` or URL)      |
| `SEMAPHORE_API_KEY`              | Server | Semaphore key; enables SMS alerts     |
| `SEMAPHORE_SENDER_NAME`          | Server | Optional approved SMS sender name     |
| `CRON_SECRET`                    | Server | Protects `/api/cron/reminders`        |
| `NEXT_PUBLIC_SITE_URL`           | Public | Site URL used in reminder SMS links   |
| `NOTIFY_SECRET`                  | Server | Lets the admin app trigger alerts     |
| `GEMINI_API_KEY`                 | Server | Gemini API key                        |
| `GEMINI_MODEL`                   | Server | Gemini model name                     |

### Patient self-service (migration `010`)

Run `database/migrations/010_patient_self_service.sql` **before** deploying this
version. The staff queue and the alerts read the new columns.

- **"3 people ahead" alert:** push and SMS, sent once per visit.
- **I'm ready:** when a patient is next, a button on the ticket page; staff see a Ready badge (migration `011`).
- **Learned wait time:** average real consultation length per department.
- **Cancel / reschedule:** tickets cancel from the status page; appointments at
  `/appointment/manage` (reference + the booking mobile number).
- **Feedback:** 1-5 rating after a completed visit, summarised on the staff
  dashboard.
- **Appointment reminders:** call `GET /api/cron/reminders` every ~15 minutes
  with `Authorization: Bearer $CRON_SECRET` (a day before, an hour before).
  Needs `SEMAPHORE_API_KEY`.

### Reception station calls (migration `012`)

The receptionist (admin app, Live queue) calls a pending patient to a
**Reception Station N** for the weight / height / blood-pressure check. The
ticket page, the on-page sound alert, push and SMS all name the station. Edit
the station list in `lib/stations.ts` (and `lib/stations.ts` in the admin app).

The admin app writes straight to the database, so it asks this app to send the
alerts: set `NOTIFY_SECRET` (same value in both apps) and `PATIENT_APP_URL` (this
app's address) in the admin app.

> **Note:** never commit `.env.local` or expose server-only keys to the client.

## Scripts

| Command         | Description                    |
| --------------- | ------------------------------ |
| `npm run dev`   | Start the dev server (webpack) |
| `npm run build` | Create a production build      |
| `npm run start` | Run the production build       |
| `npm run lint`  | Lint with ESLint               |

## Database

The Supabase/PostgreSQL schema lives in [`database/schema.sql`](./database/schema.sql). See [`database/README.md`](./database/README.md) for setup instructions.

> [!WARNING]
> The schema includes a destructive reset. Read `database/README.md` before running it against any database that holds data.

## Project Structure

```text
.
├── app/          # Routes: patient, doctor, admin, qr, api
├── components/   # Shared UI components
├── lib/          # Shared utilities and clients
├── database/     # Supabase/PostgreSQL schema and docs
└── public/       # Static assets, icons, service worker
```

## Deployment

The easiest way to deploy is the [Vercel Platform](https://vercel.com/new). Set the environment variables above in your project settings. See the [Next.js deployment docs](https://nextjs.org/docs/app/building-your-application/deploying) for details.

## License

Released under the [MIT License](./LICENSE).
