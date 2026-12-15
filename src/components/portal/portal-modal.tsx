"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";

export function PortalModal({
  open,
  onOpenChange,
  title,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs no-print" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-2xl max-h-[calc(100dvh-2rem)] flex flex-col -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-lg border border-stone-200 dark:border-slate-800 overflow-hidden no-print"
        >
          <div className="flex items-center justify-between px-5 sm:px-6 py-4 bg-white dark:bg-slate-900 shrink-0 border-b border-stone-200 dark:border-slate-800 gap-3">
            <DialogPrimitive.Title className="font-heading font-bold text-base sm:text-lg text-slate-900 dark:text-white leading-snug">
              {title}
            </DialogPrimitive.Title>
            <DialogPrimitive.Close
              aria-label="Tutup"
              className="min-w-[44px] min-h-[44px] rounded-xl text-slate-600 dark:text-slate-300 hover:bg-stone-200/70 dark:hover:bg-slate-800 flex items-center justify-center transition shrink-0"
            >
              <X size={20} />
            </DialogPrimitive.Close>
          </div>
          <div className="p-5 sm:p-6 min-h-0 overflow-y-auto overscroll-contain">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
