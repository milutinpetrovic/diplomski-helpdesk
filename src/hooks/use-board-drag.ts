/**
 * Fajl: src/hooks/use-board-drag.ts
 * Svrha: hook useBoardDrag — sva logika prevlačenja kartica na kanban tabli
 * (/tickets?view=board), odvojena od izgleda table (TicketBoard):
 *   - privremena premeštanja: kartica se odmah prikaže u novoj koloni, a
 *     vraća se nazad ako API odbije; nove kolone sa servera ih brišu
 *   - senzori za miš, dugi pritisak prstom (telefon) i tastaturu (Space,
 *     strelice levo/desno skaču po jednu kolonu, Escape)
 *   - najave za čitač ekrana (prevodi tickets.board.announce)
 *   - provera pravila pri spuštanju (boardDropTargets), potvrda pre
 *     otkazivanja i slanje API-ju (POST /status ili POST /assign za preuzimanje)
 * Koristi ga: TicketBoard. Uloge: customer, agent, admin (pravila po ulozi
 * daje board-rules.ts; API i baza ih proveravaju ponovo).
 * Povezano sa: @dnd-kit/core, board-rules.ts, useApiAction, messages/*.json.
 */
"use client";

import { useRef, useState } from "react";
import {
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import type { BoardColumnState } from "@/components/tickets/BoardColumn";
import {
  applyBoardMoves,
  boardDropTargets,
  needsDropConfirmation,
  type BoardColumnData,
  type BoardDropAction,
  type BoardUser,
} from "@/components/tickets/board-rules";
import { useApiAction } from "@/hooks/use-api-action";
import type { TicketListItem } from "@/lib/validation/tickets";
import { TICKET_STATUSES, type TicketStatus } from "@/types/domain";

/** Premeštanje koje čeka potvrdu u dijalogu (otkazivanje zahteva). */
export interface PendingDrop {
  ticket: TicketListItem;
  to: TicketStatus;
  action: BoardDropAction;
}

/** Tasteri za prevlačenje tastaturom: Space podiže i spušta (Enter ostaje „otvori zahtev“). */
const KEYBOARD_CODES = { start: ["Space"], cancel: ["Escape"], end: ["Space"] };

/**
 * Pomeranje kartice tastaturom: strelica levo/desno skače u susednu kolonu
 * (umesto podrazumevanih 25 px), pa svaki pritisak znači „jedna kolona“.
 * Ulaz: događaj tastature i stanje dnd-kit (mesto kartice i kolona).
 * Vraća: novi gornji levi ugao kartice, ili ništa za ostale tastere.
 */
const columnKeyboardCoordinates: KeyboardCoordinateGetter = (event, { context }) => {
  const step = event.code === "ArrowRight" ? 1 : event.code === "ArrowLeft" ? -1 : 0;
  const { collisionRect, droppableRects } = context;
  if (step === 0 || !collisionRect) return undefined;
  event.preventDefault();

  // Korak 1: kolone sleva nadesno i kolona u kojoj je kartica sada (po sredini kartice).
  const rects = [...droppableRects.values()].sort((a, b) => a.left - b.left);
  const center = collisionRect.left + collisionRect.width / 2;
  const current = rects.findIndex((rect) => center >= rect.left && center <= rect.right);
  const target = rects[Math.min(rects.length - 1, Math.max(0, current + step))];
  if (!target) return undefined;

  // Korak 2: kartica ide na vrh susedne kolone.
  return { x: target.left + 8, y: target.top + 40 };
};

/**
 * Logika prevlačenja na kanban tabli.
 * Ulaz: kolone sa servera i prijavljeni korisnik (ID i uloga).
 * Vraća: kolone za prikaz (sa privremenim premeštanjima), karticu koja se
 * vuče, senzore i najave za DndContext, rukovaoce događajima, stanje
 * dijaloga za potvrdu i pomoćne funkcije za kolone i kartice.
 */
export function useBoardDrag(columns: BoardColumnData[], user: BoardUser) {
  const t = useTranslations();
  const { run } = useApiAction();

  // Privremena premeštanja (ID zahteva -> novi status) dok API ne potvrdi.
  const [moves, setMoves] = useState<Record<string, TicketStatus>>({});
  // Kad stignu novi podaci sa servera (posle izmene ili real-time osvežavanja),
  // privremena premeštanja se brišu: server je tada izvor istine.
  const [serverColumns, setServerColumns] = useState(columns);
  if (serverColumns !== columns) {
    setServerColumns(columns);
    setMoves({});
  }
  const [activeId, setActiveId] = useState<UniqueIdentifier | null>(null);
  const [confirming, setConfirming] = useState<PendingDrop | null>(null);
  // Kartica je upravo spuštena: klik koji pregledač tada pošalje ne otvara zahtev.
  const justDropped = useRef(false);

  // Korak 1: kolone kakve korisnik vidi (sa privremenim premeštanjima).
  const shown = applyBoardMoves(columns, moves);
  const tickets = new Map(shown.flatMap((column) => column.items).map((item) => [item.id, item]));
  const active = activeId === null ? undefined : tickets.get(String(activeId));
  const activeTargets = active ? boardDropTargets(active, user) : undefined;

  // Korak 2: senzori — miš (posle pomeraja od 6 px, da klik ostane klik),
  // dodir (posle dugog pritiska, da se ne pomeša sa pomeranjem ekrana) i tastatura.
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, {
      keyboardCodes: KEYBOARD_CODES,
      coordinateGetter: columnKeyboardCoordinates,
    }),
  );

  /** Naziv statusa (kolone) iz ID-ja mesta za spuštanje. */
  const columnName = (id: UniqueIdentifier) => t(`ticketStatus.${String(id) as TicketStatus}`);
  /** Broj zahteva za najave (#1003). */
  const numberOf = (id: UniqueIdentifier) => tickets.get(String(id))?.number ?? "";

  // Korak 3: najave za čitač ekrana (prevedene).
  const announcements: Announcements = {
    onDragStart: ({ active: item }) =>
      t("tickets.board.announce.start", { number: numberOf(item.id) }),
    onDragOver: ({ active: item, over }) =>
      over
        ? t("tickets.board.announce.over", {
            number: numberOf(item.id),
            column: columnName(over.id),
          })
        : t("tickets.board.announce.outside", { number: numberOf(item.id) }),
    onDragEnd: ({ active: item, over }) =>
      over
        ? t("tickets.board.announce.end", {
            number: numberOf(item.id),
            column: columnName(over.id),
          })
        : t("tickets.board.announce.cancel", { number: numberOf(item.id) }),
    onDragCancel: ({ active: item }) =>
      t("tickets.board.announce.cancel", { number: numberOf(item.id) }),
  };

  /** Stanje kolone dok traje prevlačenje (za isticanje i zatamnjivanje). */
  function columnState(status: TicketStatus): BoardColumnState {
    if (!active || !activeTargets) return "idle";
    if (status === active.status) return "source";
    return activeTargets.has(status) ? "allowed" : "blocked";
  }

  /** Da li korisnik sme da pomeri ovu karticu (ima bar jednu dozvoljenu kolonu). */
  function canDrag(ticket: TicketListItem): boolean {
    return boardDropTargets(ticket, user).size > 0;
  }

  /** Da li klik na karticu treba zanemariti (upravo je spuštena posle prevlačenja). */
  function shouldIgnoreClick(): boolean {
    return justDropped.current;
  }

  /**
   * Slanje premeštanja API-ju: kartica se odmah prikaže u novoj koloni, a ako
   * API odbije, vraća se nazad (poruku greške prikazuje useApiAction).
   */
  async function commit({ ticket, to, action }: PendingDrop) {
    setConfirming(null);
    setMoves((current) => ({ ...current, [ticket.id]: to }));

    const ok =
      action === "claim"
        ? await run(
            (api) => api.post(`/tickets/${ticket.id}/assign`, { assigneeId: user.id }),
            t("tickets.actions.claimed"),
          )
        : await run(
            (api) => api.post(`/tickets/${ticket.id}/status`, { status: to }),
            t("tickets.actions.statusChanged", { status: t(`ticketStatus.${to}`) }),
          );

    if (!ok) {
      setMoves((current) => {
        const rest = { ...current };
        delete rest[ticket.id];
        return rest;
      });
    }
  }

  /** Početak prevlačenja: pamti se koja kartica se vuče. */
  function handleDragStart(event: DragStartEvent) {
    setActiveId(event.active.id);
  }

  /** Prekid prevlačenja (Escape): nijedna kartica se više ne vuče. */
  function handleDragCancel() {
    setActiveId(null);
  }

  /**
   * Spuštanje kartice: provera pravila, pa potvrda (otkazivanje) ili slanje.
   * Spuštanje u istu kolonu ili van table ne radi ništa.
   */
  function handleDragEnd({ active: item, over }: DragEndEvent) {
    setActiveId(null);
    justDropped.current = true;
    setTimeout(() => (justDropped.current = false), 100);
    const ticket = tickets.get(String(item.id));
    const to = over ? (String(over.id) as TicketStatus) : undefined;
    if (!ticket || !to || to === ticket.status || !TICKET_STATUSES.includes(to)) return;

    // Korak 1: da li je prelaz dozvoljen (ista pravila kao dugmad na stranici zahteva).
    const action = boardDropTargets(ticket, user).get(to);
    if (!action) {
      toast.error(
        t("tickets.board.notAllowed", {
          from: t(`ticketStatus.${ticket.status}`),
          to: t(`ticketStatus.${to}`),
        }),
      );
      return;
    }

    // Korak 2: otkazivanje traži potvrdu; ostalo se odmah šalje.
    const drop = { ticket, to, action };
    if (needsDropConfirmation(ticket.status, to, user.role)) setConfirming(drop);
    else void commit(drop);
  }

  return {
    shown,
    active,
    sensors,
    announcements,
    columnState,
    canDrag,
    shouldIgnoreClick,
    handleDragStart,
    handleDragEnd,
    handleDragCancel,
    confirming,
    /** Zatvara dijalog za potvrdu bez slanja. */
    closeConfirm: () => setConfirming(null),
    commit,
  };
}
