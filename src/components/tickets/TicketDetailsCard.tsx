/**
 * Fajl: src/components/tickets/TicketDetailsCard.tsx
 * Svrha: kartica „Podaci o zahtevu“ u bočnom delu stranice zahteva (UC-11):
 * podnosilac, dodeljeni agent, kategorija i datumi (kreiran, izmenjen, a
 * kad postoje i rešen i zatvoren). Datumi se prikazuju po izabranom jeziku.
 * Koristi ga: stranica /tickets/[id]. Serverska komponenta (bez stanja).
 * Povezano sa: ticket-labels.ts (naziv kategorije na izabranom jeziku),
 * prevodi tickets.detail.* i tickets.list.*.
 */
import { useFormatter, useLocale, useTranslations } from "next-intl";

import { categoryName } from "@/components/tickets/ticket-labels";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { TicketDetail } from "@/lib/validation/tickets";

/**
 * Podaci o zahtevu kao lista „naziv: vrednost“.
 * Ulaz: zahtev sa imenima podnosioca i agenta i kategorijom.
 */
export function TicketDetailsCard({ ticket }: { ticket: TicketDetail }) {
  const t = useTranslations();
  const format = useFormatter();
  const locale = useLocale();

  /** Datum i vreme za prikaz. */
  const formatDate = (value: string) =>
    format.dateTime(new Date(value), { dateStyle: "medium", timeStyle: "short" });

  // Korak 1: parovi naziv–vrednost (datumi rešavanja i zatvaranja samo ako postoje).
  const details: [string, string][] = [
    [t("tickets.detail.creator"), ticket.creator?.fullName ?? "—"],
    [t("tickets.detail.assignee"), ticket.assignee?.fullName ?? t("tickets.list.unassigned")],
    [
      t("tickets.detail.category"),
      categoryName(ticket.category, locale) ?? t("tickets.list.noCategory"),
    ],
    [t("tickets.detail.createdAt"), formatDate(ticket.createdAt)],
    [t("tickets.detail.updatedAt"), formatDate(ticket.updatedAt)],
  ];
  if (ticket.resolvedAt)
    details.push([t("tickets.detail.resolvedAt"), formatDate(ticket.resolvedAt)]);
  if (ticket.closedAt) details.push([t("tickets.detail.closedAt"), formatDate(ticket.closedAt)]);

  // Korak 2: prikaz kao lista definicija (dt/dd), čitljiva i čitaču ekrana.
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t("tickets.detail.details")}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          {details.map(([name, value]) => (
            <div key={name} className="contents">
              <dt className="text-muted-foreground">{name}</dt>
              <dd className="break-words">{value}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}
