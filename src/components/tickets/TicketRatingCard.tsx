/**
 * Fajl: src/components/tickets/TicketRatingCard.tsx
 * Svrha: kartica „Ocena“ na stranici zahteva (CSAT, UC-14, FZ-16): vlasnik
 * rešenog zahteva vidi formu za ocenu (RatingForm), a kad je ocena već data,
 * svi koji vide zahtev vide zvezdice (RatingStars). Inače se ne prikazuje.
 * Koristi ga: stranica /tickets/[id]. Serverska komponenta (forma je klijentska).
 * Povezano sa: polje permissions.canRate (TicketAccessPolicy), RatingForm,
 * RatingStars, POST /api/tickets/{id}/rating.
 */
import { useTranslations } from "next-intl";

import { RatingForm } from "@/components/tickets/RatingForm";
import { RatingStars } from "@/components/tickets/RatingStars";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { TicketDetail } from "@/lib/validation/tickets";

/**
 * Ocena zahteva.
 * Ulaz: zahtev (koriste se rating i permissions.canRate).
 * Vraća: karticu, ili ništa ako ocena ne postoji i korisnik ne sme da oceni.
 */
export function TicketRatingCard({ ticket }: { ticket: TicketDetail }) {
  const t = useTranslations();
  if (!ticket.permissions.canRate && !ticket.rating) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t("tickets.rating.title")}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {ticket.rating ? (
          <RatingStars rating={ticket.rating} />
        ) : (
          <RatingForm ticketId={ticket.id} />
        )}
      </CardContent>
    </Card>
  );
}
