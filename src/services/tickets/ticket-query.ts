/**
 * Fajl: src/services/tickets/ticket-query.ts
 * Svrha: upiti za ČITANJE zahteva iz baze:
 *   - buildTicketListQuery: upit za listu sa filterima, pretragom i
 *     sortiranjem (FZ-10, UC-10, UC-15, UC-19), bez paginacije
 *   - loadVisibleTicket: jedan zahtev koji prijavljeni korisnik sme da vidi
 * Šta korisnik sme da vidi filtrira RLS u bazi; ovde se samo slaže upit.
 * Koriste ga: TicketService (lista, detalji, izmene), CommentService i
 * RatingService (provera da je zahtev vidljiv pre komentara ili ocene).
 * Povezano sa: ticket-search.ts (tekst pretrage -> upit), ticket-mappers.ts
 * (red -> oblik za API), tabela tickets (docs/02-baza-podataka.md).
 */
import { AppError, fromDbError } from "@/lib/errors/app-error";
import {
  UNRESOLVED_FILTER,
  type Ticket,
  type TicketListQuery,
  type TicketSort,
} from "@/lib/validation/tickets";
import type { ServiceContext } from "@/services/service-context";
import { TICKET_COLUMNS, toTicket, type TicketColumns } from "@/services/tickets/ticket-mappers";
import { parseTicketSearch } from "@/services/tickets/ticket-search";
import { UNRESOLVED_TICKET_STATUSES } from "@/types/domain";

/** Sortiranje iz API-ja -> kolona u bazi i smer. */
export const SORT_COLUMNS: Record<TicketSort, { column: string; ascending: boolean }> = {
  "-createdAt": { column: "created_at", ascending: false },
  createdAt: { column: "created_at", ascending: true },
  "-updatedAt": { column: "updated_at", ascending: false },
  updatedAt: { column: "updated_at", ascending: true },
  "-priority": { column: "priority", ascending: false },
  priority: { column: "priority", ascending: true },
};

/**
 * Pravi upit za listu zahteva sa filterima, pretragom i sortiranjem, i sa
 * ukupnim brojem redova (count) za paginaciju. Stranicu (range) dodaje
 * pozivalac (TicketService.list).
 * Ulaz: ServiceContext (ko je prijavljen) i parametri liste (ticketListQuerySchema).
 * Vraća: Supabase upit spreman za .range(...).
 */
export function buildTicketListQuery(ctx: ServiceContext, query: TicketListQuery) {
  // Korak 1: osnovni upit sa ukupnim brojem (count) za paginaciju.
  let request = ctx.db.from("tickets").select(TICKET_COLUMNS, { count: "exact" });

  // Korak 2: filteri.
  // Korisnik vidi samo svoje (to garantuje i RLS; ovde je i eksplicitno).
  if (!ctx.auth.isStaff()) request = request.eq("created_by", ctx.auth.userId);
  // Status: jedan status ili „unresolved“ (svi nerešeni, filter sa kontrolnog panela).
  if (query.status === UNRESOLVED_FILTER) {
    request = request.in("status", [...UNRESOLVED_TICKET_STATUSES]);
  } else if (query.status) {
    request = request.eq("status", query.status);
  }
  if (query.priority) request = request.eq("priority", query.priority);
  if (query.categoryId) request = request.eq("category_id", query.categoryId);
  if (query.assigneeId === "me") request = request.eq("assigned_to", ctx.auth.userId);
  else if (query.assigneeId === "unassigned") request = request.is("assigned_to", null);
  else if (query.assigneeId) request = request.eq("assigned_to", query.assigneeId);

  // Korak 3: pretraga (po broju zahteva ili po rečima iz naslova i opisa).
  const search = parseTicketSearch(query.q);
  if (search.kind === "number") request = request.eq("number", search.number);
  if (search.kind === "text") {
    request = request.textSearch("search_vector", search.tsquery, { config: "simple" });
  }

  // Korak 4: sortiranje, uz broj zahteva kao drugi kriterijum, da redosled
  // bude stabilan i kad dva zahteva imaju istu vrednost.
  const sort = SORT_COLUMNS[query.sort];
  return request
    .order(sort.column, { ascending: sort.ascending })
    .order("number", { ascending: false });
}

/**
 * Učitava jedan zahtev koji prijavljeni korisnik sme da vidi.
 * Baca TICKET_NOT_FOUND i kad zahtev ne postoji i kad je tuđ (RLS ga ne
 * vraća), da se ne otkrije da tuđi zahtev postoji.
 * Koriste je TicketService, CommentService i RatingService.
 */
export async function loadVisibleTicket(ctx: ServiceContext, id: string): Promise<Ticket> {
  const { data, error } = await ctx.db
    .from("tickets")
    .select(TICKET_COLUMNS)
    .eq("id", id)
    .maybeSingle<TicketColumns>();
  if (error) throw fromDbError(error);
  if (!data) throw new AppError("TICKET_NOT_FOUND");
  return toTicket(data);
}
