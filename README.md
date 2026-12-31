# Daymark

A calm, focused daily habit tracker built with React, TypeScript, Tailwind CSS, Framer Motion (`motion/react`), and Firebase Firestore for optional cross-device cloud sync.

## How Data Is Saved

- **Signed Out (Local):** Habits, colors, and completed dates save automatically in your browser's `localStorage`.
- **Signed In (Cloud Sync):** Click **Sign in** in the header to sign in with Google. Your habits sync live across devices via Firebase Firestore (`users/{userId}/habits`), secured by Firestore security rules so only your verified account can read or edit them.
- **Migrating Local Habits:** If you already added habits locally before signing in, Daymark offers a one-click banner to import them straight into your cloud account.

## Setup & Run Locally

1. Install dependencies:
   ```bash
   npm install
   ```

2. Start the development server:
   ```bash
   npm run dev
   ```
   Open the local URL shown in the terminal (port `3000` by default).

3. Type-check, lint security rules, and build for production:
   ```bash
   npm run lint
   npx eslint firestore.rules
   npm run build
   ```

## Project Structure

- `src/App.tsx`: Main tracker layout, dual local/cloud state wiring, today's completion summary, import flow, and undo banner.
- `src/components/`: UI components (`Header`, `SyncControl`, `LocalImportBanner`, `DateCalendarPopover`, `AddHabitForm`, `HabitRow`, `SevenDayStrip`, `EmptyState`, `DeleteConfirmModal`, `UndoBanner`, `AmbientParallax`, `ErrorBoundary`).
- `src/context/AuthContext.tsx`: Google sign-in state and auth readiness gate.
- `src/services/habitsService.ts`: Firestore CRUD operations, live `onSnapshot` listener, validation, and local-to-cloud batch import.
- `src/lib/firebase.ts`: Firebase SDK initialization, connection check, and structured Firestore error handling.
- `src/utils/`: Local `localStorage` helpers (`storage.ts`), date/calendar math (`dates.ts`), and the six habit color themes (`colors.ts`).
- `firebase-blueprint.json` & `firestore.rules`: Schema blueprint and hardened security rules.
