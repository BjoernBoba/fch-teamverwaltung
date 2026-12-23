// =============================================================
// components/ui/bestaetigen-dialog.tsx – Wiederverwendbarer Bestätigungs-Dialog
// =============================================================
// Kein AlertDialogTrigger + asChild – das würde in base-ui zu verschachtelten
// <button>-Elementen führen (Hydration-Fehler). Stattdessen: kontrollierter
// open-State, onClick wird via cloneElement auf das Kind-Element gesetzt.

"use client";

import { useState, cloneElement, isValidElement } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type Props = {
  titel: string;
  beschreibung: string;
  onBestaetigen: () => void;
  bestaetigenText?: string; // Standard: "Löschen"
  isPending?: boolean;
  // Unkontrollierter Modus: children als Trigger
  children?: React.ReactNode;
  // Kontrollierter Modus: open + onOpenChange statt Trigger
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export function BestaetigenDialog({
  titel,
  beschreibung,
  onBestaetigen,
  bestaetigenText = "Löschen",
  isPending,
  children,
  open: openProp,
  onOpenChange: onOpenChangeProp,
}: Props) {
  const [offenIntern, setOffenIntern] = useState(false);

  // Kontrollierter Modus wenn open-Prop übergeben, sonst interner State
  const offen          = openProp !== undefined ? openProp : offenIntern;
  const setOffen       = onOpenChangeProp !== undefined ? onOpenChangeProp : setOffenIntern;

  // Trigger nur im unkontrollierten Modus (mit children)
  // stopPropagation verhindert, dass der Klick an klickbare Elternknoten weitergegeben wird
  const trigger = children && isValidElement(children)
    ? cloneElement(children as React.ReactElement<{ onClick?: (e: React.MouseEvent) => void }>, {
        onClick: (e: React.MouseEvent) => { e.stopPropagation(); setOffen(true); },
      })
    : children ?? null;

  return (
    <>
      {trigger}

      <AlertDialog open={offen} onOpenChange={setOffen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{titel}</AlertDialogTitle>
            <AlertDialogDescription>{beschreibung}</AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            {/* Abbrechen schließt den Dialog */}
            <AlertDialogCancel disabled={isPending}>Abbrechen</AlertDialogCancel>

            {/* Bestätigen führt Aktion aus und schließt */}
            <AlertDialogAction
              onClick={() => { onBestaetigen(); setOffen(false); }}
              disabled={isPending}
              className="bg-red-600 hover:bg-red-700 focus:ring-red-600 text-white"
            >
              {isPending ? "..." : bestaetigenText}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
