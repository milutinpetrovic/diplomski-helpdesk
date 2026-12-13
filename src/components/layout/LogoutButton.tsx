/**
 * Fajl: src/components/layout/LogoutButton.tsx
 * Svrha: dugme „Odjava“ (UC-05) u zaglavlju: POST /api/auth/logout, pa
 * potpuno učitavanje stranice /login.
 * Koristi ga: AppShell.
 */
"use client";

import { useState } from "react";
import { LogOut } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useApiClient } from "@/hooks/use-api-client";
import { ApiClientError } from "@/lib/api/client";

/** Dugme za odjavu. Uloge: svi prijavljeni. */
export function LogoutButton() {
  const t = useTranslations("nav");
  const tErrors = useTranslations("errors");
  const api = useApiClient();
  const [pending, setPending] = useState(false);

  /**
   * Odjava: server poništava sesiju i briše kolačiće; zatim POTPUNO učitavanje
   * stranice /login (ne prelaz unutar aplikacije). Tako se sigurno zatvaraju
   * real-time veza i keš stranica iz prethodne sesije, a nijedan zahtev koji je
   * krenuo pre odjave ne može da vrati korisnika na panel.
   */
  async function logout() {
    setPending(true);
    try {
      // Korak 1: odjava na serveru (ruta uvek briše kolačiće sesije).
      await api.post("/auth/logout");
    } catch (error) {
      // Korak 2: greška se samo prikaže; prelazak na /login ide u svakom slučaju,
      // a ako je sesija ostala, proxy vraća na panel pa korisnik može ponovo da pokuša.
      if (!(error instanceof ApiClientError && error.code === "UNAUTHENTICATED")) {
        toast.error(tErrors(error instanceof ApiClientError ? error.code : "INTERNAL_ERROR"));
      }
    }
    // Korak 3: potpuno učitavanje stranice za prijavu. Namerno NIJE router.push:
    // cilj je da se odbaci sve iz prethodne sesije (real-time veza, keš stranica).
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- namerno potpuno učitavanje posle odjave
    window.location.assign("/login");
  }

  return (
    <Button variant="ghost" size="sm" onClick={logout} disabled={pending}>
      <LogOut aria-hidden="true" />
      <span className="sr-only sm:not-sr-only">{t("logout")}</span>
    </Button>
  );
}
