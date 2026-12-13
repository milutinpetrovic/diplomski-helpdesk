/**
 * Unit testovi: pretvaranje redova zahteva iz baze u oblik za API
 * (src/services/tickets/ticket-mappers.ts).
 *
 * Čiste funkcije, bez baze: proverava se da snake_case kolone postaju
 * camelCase polja, da se imena i kategorije pravilno spajaju i da se iz
 * stavke istorije o dodeli ispravno čita ID agenta.
 */
import { describe, expect, it } from "vitest";

import type { Category } from "@/lib/validation/categories";
import type { ProfileSummary } from "@/lib/validation/common";
import {
  historyAssigneeId,
  toHistoryEntry,
  toTicket,
  toTicketListItem,
  type HistoryRow,
  type TicketColumns,
} from "@/services/tickets/ticket-mappers";

const AGENT_ID = "00000000-0000-4000-8000-000000000002";
const CUSTOMER_ID = "00000000-0000-4000-8000-000000000004";
const CATEGORY_ID = "00000000-0000-4000-8000-0000000000c1";

/** Red zahteva kakav vraća baza. */
const ROW: TicketColumns = {
  id: "00000000-0000-4000-8000-0000000000a1",
  number: 1042,
  title: "Štampač ne radi",
  description: "Opis problema",
  status: "in_progress",
  priority: "high",
  category_id: CATEGORY_ID,
  created_by: CUSTOMER_ID,
  assigned_to: AGENT_ID,
  first_response_at: null,
  resolved_at: null,
  closed_at: null,
  created_at: "2026-12-01T10:00:00Z",
  updated_at: "2026-12-02T10:00:00Z",
};

/** Imena po ID-ju (kao iz loadProfileSummaries). */
const PEOPLE = new Map<string, ProfileSummary>([
  [AGENT_ID, { id: AGENT_ID, fullName: "Agent Petar", role: "agent" } as ProfileSummary],
  [CUSTOMER_ID, { id: CUSTOMER_ID, fullName: "Ana", role: "customer" } as ProfileSummary],
]);

/** Kategorije po ID-ju (kao iz loadCategories). */
const CATEGORIES = new Map<string, Category>([
  [CATEGORY_ID, { id: CATEGORY_ID, slug: "hardver" } as Category],
]);

/** Pravi stavku istorije sa datom akcijom i vrednostima. */
function historyRow(
  action: HistoryRow["action"],
  oldValue: HistoryRow["old_value"],
  newValue: HistoryRow["new_value"],
): HistoryRow {
  return {
    id: "00000000-0000-4000-8000-0000000000h1",
    actor_id: AGENT_ID,
    action,
    old_value: oldValue,
    new_value: newValue,
    created_at: "2026-12-01T10:00:00Z",
  };
}

describe("toTicket", () => {
  it("kolone iz baze postaju polja za API", () => {
    expect(toTicket(ROW)).toMatchObject({
      number: 1042,
      categoryId: CATEGORY_ID,
      createdBy: CUSTOMER_ID,
      assignedTo: AGENT_ID,
      createdAt: ROW.created_at,
    });
  });
});

describe("toTicketListItem", () => {
  it("dodaje kategoriju, podnosioca i dodeljenog agenta", () => {
    const item = toTicketListItem(ROW, CATEGORIES, PEOPLE);
    expect(item.category?.slug).toBe("hardver");
    expect(item.creator?.fullName).toBe("Ana");
    expect(item.assignee?.fullName).toBe("Agent Petar");
  });

  it("nedodeljen zahtev nema agenta", () => {
    const item = toTicketListItem({ ...ROW, assigned_to: null }, CATEGORIES, PEOPLE);
    expect(item.assignee).toBeNull();
  });
});

describe("historyAssigneeId", () => {
  it("dodela: agent iz nove vrednosti", () => {
    expect(historyAssigneeId(historyRow("assigned", null, { assigned_to: AGENT_ID }))).toBe(
      AGENT_ID,
    );
  });

  it("oslobađanje: agent iz stare vrednosti", () => {
    expect(historyAssigneeId(historyRow("unassigned", { assigned_to: AGENT_ID }, null))).toBe(
      AGENT_ID,
    );
  });

  it("ostale stavke nemaju agenta", () => {
    expect(
      historyAssigneeId(historyRow("status_changed", { status: "open" }, { status: "resolved" })),
    ).toBeNull();
  });
});

describe("toHistoryEntry", () => {
  it("dodaje ime aktera i agenta i vraća vrednosti kao objekte", () => {
    const entry = toHistoryEntry(historyRow("assigned", null, { assigned_to: AGENT_ID }), PEOPLE);
    expect(entry.actor?.fullName).toBe("Agent Petar");
    expect(entry.assignee?.fullName).toBe("Agent Petar");
    expect(entry.oldValue).toBeNull();
    expect(entry.newValue).toEqual({ assigned_to: AGENT_ID });
  });
});
