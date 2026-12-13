# CLAUDE.md — Istruzioni per agenti AI

Piattaforma gestionale per accademia di tennis. Next.js 16 (App Router) + Supabase. Comunicazione con l'utente in **italiano**.

## Comandi

```bash
npm run dev            # dev server (Turbopack; Webpack in automatico se Windows blocca il compilatore nativo: scripts/next.mjs)
npm run build          # build produzione
npm run lint           # ESLint (debito noto: ~230 errori preesistenti, soprattutto any e regole React Compiler)
npm run format         # Prettier
npm test               # Jest — compilato con TypeScript (jest.transform.js), non SWC
npx tsc --noEmit       # type check (deve restare a 0 errori)
```

Dopo ogni modifica al codice: `npx tsc --noEmit` e `npm test` devono passare. Una suite (`tournament-flows.test.ts`) è saltata senza credenziali Supabase reali: è normale.

Il `tsconfig` esclude `src/__tests__`: per controllare anche i test usare un tsconfig temporaneo che li includa (e cancellare poi il file `.tsbuildinfo` generato).

Pre-commit: `.husky/pre-commit` lancia lint-staged (Prettier sui file staged); l'hook si attiva da solo con `npm install`. Il codice esistente non è ancora tutto formattato: si allinea file per file ai commit.

## Architettura in breve

- **Ruoli**: `atleta | maestro | gestore | admin` (enum `user_role`, colonna `profiles.role`). `gestore` equivale ad `admin` nella maggior parte delle API. Ruolo secondario `maestro` per i gestori in `profiles.metadata.secondary_roles`.
- **Auth API**: ogni route handler verifica l'utente. Route chiamate con `fetch` + header Bearer → `verifyAuth(request, ['admin', 'gestore'])` (`src/lib/auth/verifyAuth.ts`; l'array dei ruoli è facoltativo); route chiamate dal browser senza header → `getRouteAuth()` + `isAdmin()` / `unauthorized()` / `forbidden()` (`src/lib/auth/routeAuth.ts`). Non riscrivere a mano la verifica del token.
- **Pagine dashboard**: protezione solo client-side (layout di area + `AuthGuard`); la vera protezione dati è la RLS di Supabase e i controlli nelle API.
- **Client Supabase**: browser → `src/lib/supabase/client.ts`; server con sessione utente → `src/lib/supabase/server.ts`; server con service role → `src/lib/supabase/serverClient.ts` (**bypassa RLS**: usalo solo con controlli espliciti di ownership/ruolo). Non creare altri client con `createClient` nelle route.
- **Utente corrente lato client**: usare `getSessionUser()` (`src/lib/auth/clientSession.ts`, sessione locale, zero rete), non `supabase.auth.getUser()` che fa un round-trip al server Auth. Lato server resta obbligatorio `getUser()`/`verifyAuth`.
- **Accesso ai dati**: molte letture/scritture avvengono direttamente dalle pagine via Supabase + RLS; le API servono per service role, conflitti, email, notifiche ad altri utenti, upload. **Niente API route né metodi senza un chiamante nel frontend** (unica eccezione: `/api/health`).
- **Performance/fluidità**: i layout dashboard non bloccano il render (controllo ruolo in parallelo); niente polling stretto (preferire Realtime con filtro + fallback lento a scheda visibile); niente `setLoading(true)` sui ricaricamenti in background; librerie pesanti (Recharts) via `next/dynamic` con segnaposto ad altezza fissa; animazioni in CSS (framer-motion è stato rimosso: non reintrodurlo).
- **Proxy** (`src/proxy.ts`, ex middleware; runtime Node.js): CSRF (blocca mutazioni API con Origin non in whitelist) + rate limiting su tutte le `/api/*` (regole in `src/lib/security/rateLimitRules.ts`, contatore in memoria) + refresh sessione per le pagine. NON controlla i ruoli.
- **Validazione**: schemi Zod in `src/lib/validation/schemas.ts` (dopo `sanitizeObject()`) — usali per ogni nuovo body POST/PUT/PATCH; non passare mai il body intero a `insert`/`update` (whitelist dei campi).
- **Logging**: `src/lib/logger/secure-logger.ts` (redige campi sensibili) — mai `console.log` con dati utente. Le anomalie di sicurezza vanno in `security_events` (`logSecurityEvent`).
- **Date lato server**: sempre `timeZone: 'Europe/Rome'` in `toLocaleDateString`/`toLocaleTimeString` (Vercel gira in UTC).
- **Notifiche in-app**: tabella `notifications` con `link` a un percorso interno (non `action_url`, solo legacy). Da server: `notifyAdmins` / `notifyAthletes` / insert con service role; dal client verso altri utenti: `createNotification()` → `POST /api/notifications`.
- **Email**: Resend via `src/lib/email/` — skip silenzioso se `RESEND_API_KEY` assente; esiti registrati in `email_logs`.
- **AI News**: generazione nella Edge Function Supabase `supabase/functions/genera-news` (Gemini via REST); le route `src/app/api/ai-news/` gestiscono fonti, cron, bozze e delegano la generazione. Cron configurati in DB (`ai_news_cron` + pg_cron), NON in Vercel.
- **DB**: migrazioni `001–098` in `supabase/migrations/`, applicate a mano dallo SQL Editor (niente `supabase db push`: non c'è `config.toml`). Mai modificare migrazioni esistenti: crearne di nuove numerate progressivamente (prossima `099`). Setup da zero e oggetti rimossi: `docs/DATABASE.md`. Vincoli importanti: max 4 partecipanti per prenotazione (trigger), anti-overlap bookings (btree_gist).

## Codice condiviso: cercare prima di scrivere

Le pagine sono grandi e simili tra aree (admin, atleta, maestro): prima di scrivere una funzione di utilità in una pagina, controllare se esiste già in `src/lib/`. Se serve a più di una pagina va in `src/lib/`, non copiata.

| Serve                                                                                   | Usare                                                                                                                                                                                    |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Date delle lezioni di un corso, campo/orario in una data                                | `src/lib/courses/schedule.ts`                                                                                                                                                            |
| Conflitti corso ↔ prenotazione, campi di un corso                                       | `src/lib/bookings/courseConflicts.ts`                                                                                                                                                    |
| Orari prenotabili, conversione ora italiana ↔ UTC                                       | `src/lib/bookings/bookingTimeRestrictions.ts`                                                                                                                                            |
| Etichette e punteggio delle sfide Arena                                                 | `src/lib/arena/challengeDisplay.ts`                                                                                                                                                      |
| Punteggio tennis dei tornei, "best of", struttura torneo                                | `src/lib/tournaments/`                                                                                                                                                                   |
| News pubblicata, titolo, data della news                                                | `src/lib/news/display.ts`                                                                                                                                                                |
| ID di un video YouTube                                                                  | `src/lib/utils/youtube.ts`                                                                                                                                                               |
| Telefono: validazione, formato, modifica                                                | `src/lib/utils/phone.ts`                                                                                                                                                                 |
| Date in italiano                                                                        | `src/lib/utils/formatItalianDate.ts`                                                                                                                                                     |
| Controlli sul ruolo, etichette dei ruoli                                                | `src/lib/roles.ts` (`isAdminOrGestore`, `isStaffRole`, `isBookableCoachProfile`, `ROLE_LABELS`)                                                                                          |
| Lista dei campi                                                                         | `getCourts()` (`src/lib/courts/getCourts.ts`) o l'hook `useCourts()`                                                                                                                     |
| Blocchi campo: tipi, motivo (scrittura e lettura), generazione, titolo, icona e colore  | `src/lib/courts/blocks.ts`, `src/lib/courts/blockDisplay.ts`                                                                                                                             |
| Date degli input (`aaaa-mm-gg`, testo `gg/mm/aaaa`)                                     | `src/lib/utils/dateInput.ts`                                                                                                                                                             |
| Scelta di una data (mai un calendario scritto a mano)                                   | `src/components/ui/`: `DateCalendarPanel` (a scomparsa sotto un campo), `DatePickerModal` (finestra), `CalendarMonth` (griglia base)                                                     |
| Dettaglio sfida Arena (admin e atleta)                                                  | `src/components/arena/ChallengeDetailView.tsx`                                                                                                                                           |
| Dettaglio partecipante di un corso (iscritto o ospite)                                  | `src/components/courses/CourseParticipantView.tsx`                                                                                                                                       |
| Stato di una prenotazione (annullata, riuscita, in programma/storico), slot consecutivi | `src/lib/bookings/bookingStatus.ts` (anche `getBookingTypeLabel`, `getOccupiedSlotLabel`, `getEntryStatusLabel`, `formatEntryTimeRange`), `src/lib/bookings/mergeConsecutiveBookings.ts` |
| Barra di tab a tutta larghezza con pillola scorrevole                                   | `src/components/ui/SegmentedTabs.tsx`                                                                                                                                                    |
| Riga prenotazione / riga utente nelle liste                                             | `src/components/bookings/BookingListCard.tsx`, `src/components/users/UserListRow.tsx`                                                                                                    |
| Ricerca utenti, attività di un utente (prenotazioni, corsi, tornei, video)              | `src/lib/users/searchUsers.ts`, `src/lib/users/userActivity.ts`                                                                                                                          |
| Classi CSS composte, URL avatar, iniziali di un nome                                    | `cn()`, `getAvatarUrl()`, `getInitials()` in `src/lib/utils.ts`                                                                                                                          |

## Convenzioni

- TypeScript con `strict: false` (non introdurre `any` nuovi; il debito `no-explicit-any` è già ampio).
- Import con alias `@/*` → `src/*`.
- UI: Tailwind v4, componenti condivisi in `src/components/ui/`, icone lucide-react, toast sonner (`toastError` di `src/lib/toast.ts` per gli errori), animazioni in CSS. Solo tema chiaro: non usare la variante `dark:` né aggiungere dark mode. Una sola palette blu brand (scala Tailwind `frozen-*`) per tutte le aree; niente rosso per errori e avvisi. Le classi `*-frozen-lake-*` non generano stili (token solo in `:root`).
- Testi UI e messaggi in italiano.
- Campi/valori DB spesso in italiano (es. `news.stato`: bozza/pubblicata/scartata) — non "tradurli".
- Le pagine maestro spesso riesportano quelle atleta: una modifica alla pagina atleta vale anche per il maestro.
- Niente codice morto: export, route, componenti e dipendenze senza un utilizzatore vanno rimossi, non lasciati "per dopo". `npx knip` aiuta a trovarli (falsi positivi noti: `supabase/functions/genera-news`, `lint-staged`, `@next/swc-win32-x64-msvc`).
- Documentazione: aggiornare il file di `docs/` interessato e `CHANGELOG.md` insieme al codice; non scrivere nei documenti conteggi (pagine, route, test) o date che invecchiano.

## Cosa NON fare senza conferma esplicita

- Modificare o eliminare **migrazioni SQL esistenti**, policy RLS o funzioni DB.
- Usare la **service role key** in nuovi endpoint senza controllo di ownership/ruolo.
- Cambiare `next.config.ts` (security headers/CSP), `proxy.ts` o `verifyAuth.ts`.
- Aggiungere dipendenze o integrare servizi esterni (Stripe e Sentry NON sono integrati: non aggiungerli per completare vecchi riferimenti).
- Commit/push: solo su richiesta.

## Riferimenti

- `README.md` — panoramica, setup, comandi, indice della documentazione
- `docs/` — `ARCHITECTURE`, `FEATURES`, `ROLES`, `API`, `DATABASE`, `FRONTEND` (convenzioni e design system), `DEPLOYMENT`, `ARENA`, `EMAIL`, `AI-NEWS`
- `.env.example` — tutte le variabili d'ambiente effettivamente usate
- `CHANGELOG.md` — storico delle modifiche
- `.github/copilot-instructions.md` — versione ridotta di queste regole per GitHub Copilot: tenerla allineata
