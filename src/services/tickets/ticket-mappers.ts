/**
 * Fajl: src/services/tickets/ticket-mappers.ts
 * Svrha: pretvaranje redova iz baze (snake_case kolone) u oblik koji vraća
 * API (camelCase polja iz Zod šema u src/lib/validation/tickets.ts):
 *   - zahtev (toTicket), stavka liste (toTicketListItem)
 *   - ocena (toRating), stavka istorije (toHistoryEntry)
 * Ovde nema upita ni pravila pristupa; to su čiste funkcije, pa se lako
 * testiraju i čitaju.
 * Koriste ga: TicketService (ticket-service.ts), ticket-query.ts
 * (loadVisibleTicket) i RatingService (toRating).
 * Povezano sa: tabele tickets, ticket_ratings, ticket_history
 * (docs/02-baza-podataka.md), pogled profile_summaries (imena preko lookups.ts).
 */
import type { Category } from "@/lib/validation/categories";
import type { ProfileSummary } from "@/lib/validation/common";
import type { TicketRating } from "@/lib/validation/ratings";
import type { Ticket, TicketHistoryEntry, TicketListItem } from "@/lib/validation/tickets";
import { pick } from "@/services/shared/lookups";
import type { Database, Json } from "@/types/database";

/** Kategorije po ID-ju (rezultat loadCategories). */
type CategoryMap = Map<string, Category>;

/** Imena korisnika po ID-ju (rezultat loadProfileSummaries). */
type PeopleMap = Map<string, ProfileSummary>;

/** Red tabele tickets, kako ga vraća Supabase. */
export type TicketRow = Database["public"]["Tables"]["tickets"]["Row"];

/** Red tabele ticket_ratings. */
type RatingRow = Database["public"]["Tables"]["ticket_ratings"]["Row"];

/** Red tabele ticket_history (kolone koje servis čita). */
export type HistoryRow = Pick<
  Database["public"]["Tables"]["ticket_history"]["Row"],
  "id" | "actor_id" | "action" | "old_value" | "new_value" | "created_at"
>;

/** Kolone zahteva koje API vraća (bez search_vector, koji služi samo za pretragu). */
export const TICKET_COLUMNS =
  "id, number, title, description, status, priority, category_id, created_by, assigned_to, " +
  "first_response_at, resolved_at, closed_at, created_at, updated_at";

/** Kolone ocene koje API vraća. */
export const RATING_COLUMNS = "id, ticket_id, rated_by, score, comment, created_at";

/** Kolone istorije koje API vraća. */
export const HISTORY_COLUMNS = "id, actor_id, action, old_value, new_value, created_at";

/** Red zahteva bez kolone za pretragu. */
export type TicketColumns = Omit<TicketRow, "search_vector">;

/** Pretvara red zahteva (snake_case) u oblik za API (camelCase). */
export function toTicket(row: TicketColumns): Ticket {
  return {
    id: row.id,
    number: row.number,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    categoryId: row.category_id,
    createdBy: row.created_by,
    assignedTo: row.assigned_to,
    firstResponseAt: row.first_response_at,
    resolvedAt: row.resolved_at,
    closedAt: row.closed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Pretvara red zahteva u stavku liste (GET /api/tickets).
 * Ulaz: red i već učitane kategorije i imena (jedan upit za celu stranicu).
 */
export function toTicketListItem(
  row: TicketColumns,
  categories: CategoryMap,
  people: PeopleMap,
): TicketListItem {
  return {
    id: row.id,
    number: row.number,
    title: row.title,
    status: row.status,
    priority: row.priority,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    category: pick(categories, row.category_id),
    creator: pick(people, row.created_by),
    assignee: pick(people, row.assigned_to),
  };
}

/** Pretvara red ocene u oblik za API. */
export function toRating(row: RatingRow): TicketRating {
  return {
    id: row.id,
    ticketId: row.ticket_id,
    ratedBy: row.rated_by,
    score: row.score,
    comment: row.comment,
    createdAt: row.created_at,
  };
}

/** JSON vrednost iz istorije kao objekat (ili null). */
export function asRecord(value: Json | null): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value : null;
}

/**
 * Za stavku dodele u istoriji vraća ID agenta (assigned_to iz vrednosti):
 * kod „assigned“ iz nove vrednosti, kod „unassigned“ iz stare. Za ostale
 * stavke vraća null.
 */
export function historyAssigneeId(entry: HistoryRow): string | null {
  if (entry.action !== "assigned" && entry.action !== "unassigned") return null;
  const values = entry.action === "assigned" ? entry.new_value : entry.old_value;
  const assignedTo = asRecord(values)?.assigned_to;
  return typeof assignedTo === "string" ? assignedTo : null;
}

/**
 * Pretvara stavku istorije u oblik za API (GET /api/tickets/{id}/history).
 * Ulaz: red istorije i već učitana imena aktera i agenata.
 */
export function toHistoryEntry(entry: HistoryRow, people: PeopleMap): TicketHistoryEntry {
  return {
    id: entry.id,
    action: entry.action,
    actor: pick(people, entry.actor_id),
    assignee: pick(people, historyAssigneeId(entry)),
    oldValue: asRecord(entry.old_value),
    newValue: asRecord(entry.new_value),
    createdAt: entry.created_at,
  };
}
