/**
 * Fajl: src/components/auth/DemoLoginButtons.tsx
 * Svrha: okvir „Demo nalozi“ ispod forme za prijavu — po jedno dugme za svaki
 * demo nalog (administrator, agenti, korisnici). Klik popuni email i lozinku i
 * odmah pošalje formu, pa se na odbrani ništa ne kuca.
 * Koristi ga: LoginForm.tsx (prikazuje se samo kad stranica /login prosledi
 * demo naloge, tj. kad je DEMO_LOGIN_ENABLED=true).
 * Povezano sa: src/lib/auth/demo-accounts.ts, prevodi `auth.demo.*`.
 */
"use client";

import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import type { DemoAccount } from "@/lib/auth/demo-accounts";

/**
 * Dugmad za demo prijavu.
 * Ulaz: accounts — demo nalozi; onSelect — šta forma radi sa izabranim nalogom
 * (popuni polja i pošalje); disabled — dok prijava traje, dugmad su isključena.
 * Uloge: gost.
 */
export function DemoLoginButtons({
  accounts,
  onSelect,
  disabled,
}: {
  accounts: readonly DemoAccount[];
  onSelect: (account: DemoAccount) => void;
  disabled: boolean;
}) {
  const t = useTranslations("auth.demo");

  return (
    // Zaseban odeljak sa naslovom, da ga čitač ekrana najavi kao celinu.
    <section aria-labelledby="demo-login-title" className="rounded-md border border-dashed p-3">
      <h2 id="demo-login-title" className="text-sm font-medium">
        {t("title")}
      </h2>
      <p className="mt-1 text-xs text-muted-foreground">{t("hint")}</p>
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {accounts.map((account) => (
          // type="button": dugme ne šalje formu samo, nego preko onSelect (posle popunjavanja polja).
          <Button
            key={account.email}
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={() => onSelect(account)}
          >
            {t(`accounts.${account.labelKey}`)}
          </Button>
        ))}
      </div>
    </section>
  );
}
