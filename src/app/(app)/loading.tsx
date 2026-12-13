/**
 * Fajl: src/app/(app)/loading.tsx
 * Svrha: privremeni prikaz („kostur“ stranice) dok server priprema stranicu
 * zaštićenog dela (panel, zahtevi, analitika, admin...).
 * Zašto: bez ovog fajla klik na link u meniju ne pokazuje ništa dok server ne
 * završi sve upite, pa aplikacija deluje kao da „koči“. Sa njim Next.js odmah
 * prikazuje zaglavlje i meni (layout ostaje) i ovaj kostur, a pravi sadržaj
 * stiže čim bude spreman. Next.js ga takođe unapred učitava (prefetch) za linkove
 * koji su na ekranu, pa je prelaz trenutan.
 * Povezano sa: src/app/(app)/layout.tsx (AppShell ostaje vidljiv), prevod common.loading.
 */
import { getTranslations } from "next-intl/server";

/** Kostur stranice: naslov, tri kartice i lista (sivi blokovi koji „pulsiraju“). */
export default async function AppLoading() {
  const t = await getTranslations("common");

  return (
    // role="status": čitač ekrana najavi „Učitavanje…“; sivi blokovi su samo ukras.
    <div role="status" className="flex flex-col gap-6">
      <span className="sr-only">{t("loading")}</span>
      <div aria-hidden="true" className="flex animate-pulse flex-col gap-6">
        {/* Naslov i opis stranice */}
        <div className="flex flex-col gap-2">
          <div className="h-7 w-48 rounded-md bg-muted" />
          <div className="h-4 w-72 max-w-full rounded-md bg-muted" />
        </div>
        {/* Red kartica (kao brojevi na panelu) */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="h-24 rounded-xl bg-muted" />
          <div className="h-24 rounded-xl bg-muted" />
          <div className="h-24 rounded-xl bg-muted" />
        </div>
        {/* Lista ili tabela */}
        <div className="h-64 rounded-xl bg-muted" />
      </div>
    </div>
  );
}
