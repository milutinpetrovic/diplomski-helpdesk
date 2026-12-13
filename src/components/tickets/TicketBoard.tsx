/**
 * Fajl: src/components/tickets/TicketBoard.tsx
 * Svrha: kanban tabla zahteva (/tickets?view=board, UC-13, UC-16, UC-17):
 *   - pet kolona, po jedna za svaki status (BoardColumn)
 *   - prevlačenjem kartice u drugu kolonu menja se status zahteva
 *     (POST /api/tickets/{id}/status); agent prevlačenjem nedodeljenog
 *     otvorenog zahteva u „U obradi“ preuzima zahtev (POST /api/tickets/{id}/assign)
 *   - dozvoljene kolone daje boardDropTargets (ista tabela prelaza kao dugmad
 *     na stranici zahteva); API i baza iste provere rade ponovo
 *   - kartica se odmah premesti; ako API odbije, vraća se nazad uz prevedenu
 *     poruku (useApiAction), a otkazivanje (korisnik: otvoren -> zatvoren)
 *     prvo traži potvrdu u dijalogu
 *   - miš, dugi pritisak prstom (telefon) i tastatura (Space, strelice levo/desno,
 *     Space, Escape), uz najave za čitač ekrana na srpskom i engleskom
 * Osvežavanje uživo dolazi od postojećeg real-time sloja (router.refresh), a
 * tabla tada odbacuje svoja privremena premeštanja i prikazuje stanje sa servera.
 * Koristi ga: stranica /tickets. Klijentska komponenta. Uloge: customer, agent, admin.
 * Ovaj fajl crta tablu (kolone, lebdeća kartica, dijalog); logika prevlačenja
 * (senzori, najave, pravila, slanje API-ju) je u hook-u useBoardDrag.
 * Povezano sa: useBoardDrag (src/hooks/use-board-drag.ts), board-rules.ts,
 * BoardColumn, BoardCard, @dnd-kit/core.
 */
"use client";

import { DndContext, DragOverlay } from "@dnd-kit/core";
import { useTranslations } from "next-intl";

import { BoardCardContent, boardCardClass } from "@/components/tickets/BoardCard";
import { BoardColumn } from "@/components/tickets/BoardColumn";
import type { BoardColumnData, BoardUser } from "@/components/tickets/board-rules";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useBoardDrag } from "@/hooks/use-board-drag";
import { cn } from "@/lib/utils";

/**
 * Kanban tabla.
 * Ulaz: kolone sa servera, prijavljeni korisnik (ID i uloga) i da li se na
 * karticama vidi podnosilac (tim podrške).
 */
export function TicketBoard({
  columns,
  user,
  showCreator,
}: {
  columns: BoardColumnData[];
  user: BoardUser;
  showCreator: boolean;
}) {
  const t = useTranslations();
  // Sva logika prevlačenja (stanje, senzori, najave, pravila, API).
  const board = useBoardDrag(columns, user);
  const { active, confirming } = board;

  return (
    <>
      <DndContext
        sensors={board.sensors}
        accessibility={{
          announcements: board.announcements,
          screenReaderInstructions: { draggable: t("tickets.board.instructions") },
        }}
        onDragStart={board.handleDragStart}
        onDragEnd={board.handleDragEnd}
        onDragCancel={board.handleDragCancel}
      >
        {/* Kolone: na užem ekranu se pomeraju vodoravno (samo tabla, ne cela stranica). */}
        <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:px-0">
          {board.shown.map((column) => (
            <BoardColumn
              key={column.status}
              status={column.status}
              items={column.items}
              total={column.total}
              showAllHref={column.showAllHref}
              state={board.columnState(column.status)}
              canDrag={board.canDrag}
              showCreator={showCreator}
              shouldIgnoreClick={board.shouldIgnoreClick}
            />
          ))}
        </div>

        {/* Lebdeća kopija kartice koja prati pokazivač (iznad svih kolona). */}
        <DragOverlay dropAnimation={null}>
          {active ? (
            <div className={cn(boardCardClass, "w-[16rem] cursor-grabbing shadow-lg")}>
              <BoardCardContent ticket={active} showCreator={showCreator} />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {/* Potvrda otkazivanja (korisnik posle ne može sam da vrati zahtev). */}
      <Dialog open={confirming !== null} onOpenChange={(open) => !open && board.closeConfirm()}>
        {confirming ? (
          <DialogContent closeLabel={t("common.closeDialog")}>
            <DialogHeader>
              <DialogTitle>
                {t("tickets.board.cancelTitle", { number: confirming.ticket.number })}
              </DialogTitle>
              <DialogDescription>{t("tickets.actions.cancelConfirm")}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={board.closeConfirm}>
                {t("tickets.actions.cancelNo")}
              </Button>
              <Button variant="destructive" onClick={() => void board.commit(confirming)}>
                {t("tickets.actions.cancelYes")}
              </Button>
            </DialogFooter>
          </DialogContent>
        ) : null}
      </Dialog>
    </>
  );
}
