/**
 * Fajl: src/app/(app)/tickets/[id]/page.tsx
 * Svrha: stranica /tickets/[id] — detalji jednog zahteva (UC-11) i sve radnje nad njim:
 *   - zaglavlje: broj, naslov, status i prioritet
 *   - opis, komentari i forma za komentar (UC-12, UC-18)
 *   - bočni deo: podaci o zahtevu, akcije (preuzmi, dodeli, promeni status;
 *     UC-13, UC-16, UC-17, UC-20), ocena (UC-14) i istorija promena (FZ-9)
 * Podaci se čitaju na serveru preko istih servisa kao API rute; izmene idu
 * kroz API (klijentske komponente), pa se stranica osveži (router.refresh).
 * Pristup: customer (samo svoj zahtev), agent, admin. Zahtev koji ne postoji
 * ili nije dostupan prikazuje stranicu „Zahtev nije pronađen“ (not-found.tsx).
 * Delovi stranice su komponente u src/components/tickets/: TicketHeader,
 * TicketActions, TicketComments, TicketRatingCard, TicketDetailsCard, TicketHistory;
 * ovaj fajl učitava podatke i raspoređuje delove.
 * Povezano sa: TicketService, CommentService, UserAdminService, CategoryService.
 */
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { TicketActions } from "@/components/tickets/TicketActions";
import { TicketComments } from "@/components/tickets/TicketComments";
import { TicketDetailsCard } from "@/components/tickets/TicketDetailsCard";
import { TicketHeader } from "@/components/tickets/TicketHeader";
import { TicketHistory } from "@/components/tickets/TicketHistory";
import { TicketRatingCard } from "@/components/tickets/TicketRatingCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TicketLiveRefresh } from "@/components/notifications/LiveRefresh";
import { requireCurrentUser, type CurrentUser } from "@/lib/auth/server-session";
import { AppError } from "@/lib/errors/app-error";
import { uuidSchema } from "@/lib/validation/common";
import type { TicketDetail } from "@/lib/validation/tickets";
import { UserAdminService } from "@/services/admin/user-admin-service";
import { CategoryService } from "@/services/categories/category-service";
import { CommentService } from "@/services/comments/comment-service";
import { TicketService } from "@/services/tickets/ticket-service";

/**
 * Učitava zahtev ili prikazuje „Zahtev nije pronađen“.
 * Neispravan ID u adresi i zahtev bez pristupa (TICKET_NOT_FOUND) daju isti
 * odgovor, da se ne otkriva da tuđi zahtev postoji.
 */
async function loadTicket(user: CurrentUser, id: string): Promise<TicketDetail> {
  if (!uuidSchema.safeParse(id).success) notFound();
  try {
    return await new TicketService(user.ctx).getById(id);
  } catch (error) {
    if (error instanceof AppError && error.code === "TICKET_NOT_FOUND") notFound();
    throw error;
  }
}

/** Naslov taba: „#1001 Ne radi štampač…“. */
export async function generateMetadata({ params }: PageProps<"/tickets/[id]">) {
  const user = await requireCurrentUser();
  const ticket = await loadTicket(user, (await params).id);
  return { title: `#${ticket.number} ${ticket.title}` };
}

/** Stranica zahteva (serverska komponenta). */
export default async function TicketPage({ params }: PageProps<"/tickets/[id]">) {
  const user = await requireCurrentUser();
  const { ctx, profile } = user;
  const t = await getTranslations();

  // Korak 1: zahtev (sa dozvolama za prijavljenog korisnika).
  const ticket = await loadTicket(user, (await params).id);
  const isAdmin = profile.role === "admin";

  // Korak 2: komentari, istorija, kategorije (za nazive u istoriji) i — samo
  // adminu koji sme da dodeljuje — spisak tima, paralelno.
  const categoryService = new CategoryService(ctx);
  const [comments, history, categories, agents] = await Promise.all([
    new CommentService(ctx).list(ticket.id),
    new TicketService(ctx).getHistory(ticket.id),
    isAdmin ? categoryService.listAll() : categoryService.listActive(),
    isAdmin && ticket.permissions.canAssign
      ? new UserAdminService(ctx).listAgents()
      : Promise.resolve([]),
  ]);

  return (
    <>
      {/* Real-time: komentari, status i dodela drugih se vide bez reload-a (FZ-13). */}
      <TicketLiveRefresh ticketId={ticket.id} userId={profile.id} />
      {/* Povratak na listu i zaglavlje zahteva (broj, naslov, status, prioritet). */}
      <TicketHeader ticket={ticket} />

      {/*
        Raspored: na računaru dve kolone (sadržaj levo; akcije, ocena, podaci i
        istorija desno). Na telefonu jedna kolona, a akcije su odmah ispod
        zaglavlja, da se ne traže na dnu stranice.
      */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <Card className="lg:col-start-2 lg:row-start-1">
          <CardHeader>
            <CardTitle>
              <h2>{t("tickets.actions.title")}</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <TicketActions
              ticket={ticket}
              currentUserId={profile.id}
              role={profile.role}
              agents={agents}
            />
          </CardContent>
        </Card>

        <div className="flex flex-col gap-6 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <Card>
            <CardHeader>
              <CardTitle>
                <h2>{t("tickets.detail.description")}</h2>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm break-words whitespace-pre-wrap">{ticket.description}</p>
            </CardContent>
          </Card>
          <TicketComments
            ticketId={ticket.id}
            comments={comments}
            canComment={ticket.permissions.canComment}
            canCommentInternal={ticket.permissions.canCommentInternal}
          />
        </div>

        <aside className="flex flex-col gap-6 lg:col-start-2 lg:row-start-2">
          {/* Ocena: forma za vlasnika rešenog zahteva, ili već data ocena. */}
          <TicketRatingCard ticket={ticket} />
          {/* Podnosilac, agent, kategorija i datumi. */}
          <TicketDetailsCard ticket={ticket} />
          <TicketHistory entries={history} categories={categories} />
        </aside>
      </div>
    </>
  );
}
