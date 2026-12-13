/**
 * Unit testovi: demo prijava na stranici /login (src/lib/auth/demo-accounts.ts).
 *
 * Proverava: dugmad se prikazuju samo uz DEMO_LOGIN_ENABLED=true (podrazumevano
 * isključeno, pa lozinka ne stiže u pregledač), spisak pokriva sve tri uloge,
 * a svaki nalog ima prevod naziva dugmeta na oba jezika.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

import { DEMO_ACCOUNTS, getDemoAccounts, isDemoLoginEnabled } from "@/lib/auth/demo-accounts";
import { USER_ROLES } from "@/types/domain";
import en from "../../messages/en.json";
import sr from "../../messages/sr.json";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("uključivanje demo prijave", () => {
  it("podrazumevano je isključena (bez promenljive nema dugmadi)", () => {
    vi.stubEnv("DEMO_LOGIN_ENABLED", undefined);
    expect(isDemoLoginEnabled()).toBe(false);
    expect(getDemoAccounts()).toEqual([]);
  });

  it.each(["false", "1", "TRUE", ""])("vrednost %j je ne uključuje", (value) => {
    vi.stubEnv("DEMO_LOGIN_ENABLED", value);
    expect(getDemoAccounts()).toEqual([]);
  });

  it("DEMO_LOGIN_ENABLED=true daje sve demo naloge", () => {
    vi.stubEnv("DEMO_LOGIN_ENABLED", "true");
    expect(isDemoLoginEnabled()).toBe(true);
    expect(getDemoAccounts()).toBe(DEMO_ACCOUNTS);
  });
});

describe("spisak demo naloga", () => {
  it("pokriva svaku ulogu (korisnik, agent, admin)", () => {
    const roles = new Set(DEMO_ACCOUNTS.map((account) => account.role));
    expect([...roles].sort()).toEqual([...USER_ROLES].sort());
  });

  it("nalozi su iz seed-a (*@helpdesk.test) i bez duplikata", () => {
    const emails = DEMO_ACCOUNTS.map((account) => account.email);
    expect(new Set(emails).size).toBe(emails.length);
    for (const email of emails) expect(email).toMatch(/^[a-z0-9]+@helpdesk\.test$/);
  });

  it("svako dugme ima naziv na srpskom i engleskom", () => {
    for (const { labelKey } of DEMO_ACCOUNTS) {
      expect(sr.auth.demo.accounts[labelKey]).toBeTruthy();
      expect(en.auth.demo.accounts[labelKey]).toBeTruthy();
    }
  });
});
