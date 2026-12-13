/**
 * Fajl: src/components/tickets/TicketHeader.tsx
 * Svrha: zaglavlje stranice zahteva (UC-11): link „nazad na listu“, broj
 * zahteva, naslov i oznake statusa i prioriteta.
 * Koristi ga: stranica /tickets/[id]. Serverska komponenta (bez stanja).
 * Povezano sa: TicketBadges (oznake), prevodi tickets.detail.*.
 */
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useTranslations } from "next-intl";

import { TicketPriorityBadge, TicketStatusBadge } from "@/components/tickets/TicketBadges";
import type { TicketDetail } from "@/lib/validation/tickets";

/**
 * Zaglavlje zahteva.
 * Ulaz: zahtev (koriste se broj, naslov, status i prioritet).
 */
export function TicketHeader({ ticket }: { ticket: TicketDetail }) {
  const t = useTranslations();

  return (
    <>
      {/* Povratak na listu zahteva. */}
      <Link
        href="/tickets"
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {t("tickets.detail.back")}
      </Link>
      {/* Broj, naslov i oznake statusa i prioriteta. */}
      <div className="mb-6 flex flex-col gap-2">
        <p className="font-mono text-sm text-muted-foreground">#{ticket.number}</p>
        <h1 className="text-2xl font-semibold tracking-tight break-words">{ticket.title}</h1>
        <div className="flex flex-wrap gap-2">
          <TicketStatusBadge status={ticket.status} />
          <TicketPriorityBadge priority={ticket.priority} />
        </div>
      </div>
    </>
  );
}
