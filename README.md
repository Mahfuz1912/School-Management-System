# SUPA Project

School management system built with Next.js, TypeScript, Tailwind CSS, shadcn/ui, Supabase, and Prisma.

## Tech Stack

- **Framework:** Next.js (App Router)
- **Language:** TypeScript
- **Styling:** Tailwind CSS v4
- **Components:** shadcn/ui (Radix, Neutral theme)
- **Database ORM:** Prisma
- **Auth & Backend:** Supabase
- **Auth Provider:** Google OAuth
- **SMS:** SMS Gateway integration

## Getting Started

### Prerequisites

- Node.js 18+
- npm, yarn, or pnpm
- PostgreSQL database
- Supabase project ([supabase.com](https://supabase.com))

### 1. Install dependencies

```bash
npm install
```

### 2. Set up environment variables

```bash
cp .env.example .env.local
```

Fill in the values in `.env.local`. See `.env.example` for details on each variable.

> **Important:** `SUPABASE_SERVICE_ROLE_KEY` must never be prefixed with `NEXT_PUBLIC_`. It grants admin-level access and should only be used in server-side code (API routes).

### 3. Set up the database

```bash
npx prisma generate
npx prisma db push
```

Or to use migrations:

```bash
npx prisma migrate dev --name init
```

### 4. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Scripts

| Command                | Description                      |
| ---------------------- | -------------------------------- |
| `npm run dev`          | Start development server         |
| `npm run build`        | Build for production             |
| `npm run start`        | Start production server          |
| `npm run lint`         | Run ESLint                       |
| `npm run format`       | Format code with Prettier        |
| `npm run format:check` | Check formatting without writing |

## Project Structure

```
├── app/
│   ├── (admin)/          # Admin route group (layout only)
│   ├── (headteacher)/    # Headteacher route group (layout only)
│   ├── (teacher)/        # Teacher route group (layout only)
│   ├── (student)/        # Student route group (layout only)
│   ├── api/              # API routes
│   ├── login/            # Login page
│   ├── result-lookup/    # Public result lookup
│   ├── globals.css       # Global styles + shadcn theme
│   ├── layout.tsx        # Root layout
│   └── page.tsx          # Home page
├── components/
│   └── ui/               # shadcn/ui components
├── hooks/                # Custom React hooks
├── lib/
│   ├── db.ts             # Prisma client singleton
│   └── utils.ts          # Utility functions (cn)
├── prisma/
│   └── schema.prisma     # Database schema
├── .env.example          # Environment variable template
├── components.json       # shadcn/ui configuration
├── eslint.config.mjs     # ESLint config
├── next.config.ts        # Next.js config
├── postcss.config.mjs    # PostCSS config
├── .prettierrc           # Prettier config
└── tsconfig.json         # TypeScript config
```

## Adding shadcn/ui Components

```bash
npx shadcn@latest add <component-name>
```

Available components: button, card, table, form, input, dialog, badge, sonner (toast).

## Learn More

- [Next.js Documentation](https://nextjs.org/docs)
- [shadcn/ui Documentation](https://ui.shadcn.com)
- [Prisma Documentation](https://www.prisma.io/docs)
- [Supabase Documentation](https://supabase.com/docs)
