# AlimaCare Patient

Patient-facing web app for AlimaCare: an adaptive intake router with generated queue tickets and live queue status.

## Features

- Adaptive intake for self or guardian, across consultation, diagnostic, and emergency visits
- Generated ticket numbers (OPD / LAB / ER)
- Live queue status
- Web push notifications and QR codes

## Tech Stack

- [Next.js](https://nextjs.org) 16 (App Router) with React 19
- [Supabase](https://supabase.com) (PostgreSQL) via `@supabase/ssr`
- Tailwind CSS 4
- `web-push`, `qrcode`, `lucide-react`

## Getting Started

Install dependencies and start the development server:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to see the result. Edit `app/page.tsx` and the page updates automatically.

## Scripts

| Command         | Description                      |
| --------------- | -------------------------------- |
| `npm run dev`   | Start the dev server (webpack)   |
| `npm run build` | Create a production build        |
| `npm run start` | Run the production build         |
| `npm run lint`  | Lint with ESLint                 |

## Database

The Supabase/PostgreSQL schema lives in [`database/schema.sql`](./database/schema.sql). See [`database/README.md`](./database/README.md) for setup instructions.

> **Warning:** the schema includes a destructive reset. Read `database/README.md` before running it.

## Project Structure

```
app/          Next.js routes and pages
components/   Shared UI components
lib/          Shared utilities and clients
database/     Supabase/PostgreSQL schema and docs
public/       Static assets
```

## Learn More

- [Next.js Documentation](https://nextjs.org/docs)
- [Supabase Documentation](https://supabase.com/docs)

## Deploy

Deploy with the [Vercel Platform](https://vercel.com/new). See the [Next.js deployment docs](https://nextjs.org/docs/app/building-your-application/deploying) for details.
