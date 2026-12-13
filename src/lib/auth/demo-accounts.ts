/**
 * Fajl: src/lib/auth/demo-accounts.ts
 * Svrha: spisak demo naloga za brzu prijavu jednim klikom na stranici /login
 * (samo za demonstraciju i odbranu rada) i provera da li je ta prijava uključena.
 * Koriste ga: src/app/(auth)/login/page.tsx (serverska stranica), koja spisak
 * prosleđuje formi LoginForm samo kad je DEMO_LOGIN_ENABLED=true.
 * Povezano sa: supabase/seed.sql (isti nalozi i lozinka), .env.example, README.md.
 *
 * Bezbednost: fajl se uvozi samo na serveru. Kad je demo prijava isključena,
 * lozinka ne stiže u pregledač (ni u HTML, ni u JavaScript paket).
 */
import type { UserRole } from "@/types/domain";

/** Jedan demo nalog: email, lozinka, uloga i ključ prevoda za naziv dugmeta. */
export type DemoAccount = {
  email: string;
  password: string;
  role: UserRole;
  /** Ključ u `auth.demo.accounts.<labelKey>` (messages/*.json). */
  labelKey: "admin" | "agent" | "agent2" | "ana" | "marko";
};

/** Lozinka svih demo naloga iz supabase/seed.sql. */
const DEMO_PASSWORD = "Lozinka123!";

/**
 * Demo nalozi iz supabase/seed.sql, redom kojim se prikazuju dugmad:
 * administrator, dva agenta, dva korisnika.
 */
export const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  { email: "admin@helpdesk.test", password: DEMO_PASSWORD, role: "admin", labelKey: "admin" },
  { email: "agent@helpdesk.test", password: DEMO_PASSWORD, role: "agent", labelKey: "agent" },
  { email: "agent2@helpdesk.test", password: DEMO_PASSWORD, role: "agent", labelKey: "agent2" },
  { email: "ana@helpdesk.test", password: DEMO_PASSWORD, role: "customer", labelKey: "ana" },
  { email: "marko@helpdesk.test", password: DEMO_PASSWORD, role: "customer", labelKey: "marko" },
];

/**
 * Da li se na /login prikazuju dugmad za demo prijavu.
 * Podrazumevano NE; uključuje se samo sa DEMO_LOGIN_ENABLED=true
 * (lokalno, u CI-u i na demo serveru za odbranu).
 */
export function isDemoLoginEnabled(): boolean {
  return process.env.DEMO_LOGIN_ENABLED === "true";
}

/**
 * Demo nalozi za prikaz na stranici /login.
 * Vraća: spisak naloga ako je demo prijava uključena, inače prazan niz.
 */
export function getDemoAccounts(): readonly DemoAccount[] {
  return isDemoLoginEnabled() ? DEMO_ACCOUNTS : [];
}
