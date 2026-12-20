"use client";

import React from "react";
import dynamic from "next/dynamic";
import { cn } from "@/gradian-ui/shared/utils";
import { BarcodeCanvas } from "@/gradian-ui/barcode-management/barcode-generator";

const QRCodeCanvas = dynamic(
  () =>
    import("@/gradian-ui/barcode-management/barcode-generator/components/QRCodeCanvas").then(
      (mod) => mod.QRCodeCanvas
    ),
  { ssr: false }
);

export type TicketCardBarcodeType = "qr" | "barcode" | "datamatrix";

export interface TicketCardFooterProps {
  /** Raw value to encode (shown as text and in the graphic). */
  barcodeValue: string;
  /** Symbology to render: qr, 1D barcode (Code128), or DataMatrix. */
  barcodeType: TicketCardBarcodeType;
  className?: string;
}

const SoftRule = () => (
  <div
    className="h-px w-full bg-gradient-to-r from-transparent via-slate-300/80 to-transparent dark:via-slate-600/70"
    aria-hidden="true"
  />
);

/** Quiet-zone chrome: white in light mode; dark shell in dark mode (symbol stays on white). */
const TICKET_GRAPHIC_WRAP_CLASS =
  "flex justify-center items-center p-2.5 rounded-2xl mx-auto ring-1 ring-slate-200/70 dark:ring-slate-600/60 bg-white dark:bg-slate-900/90";

export function TicketCardFooter({
  barcodeValue,
  barcodeType,
  className,
}: TicketCardFooterProps) {
  return (
    <div className={cn("flex min-w-0 flex-col items-center px-3 pb-4 sm:px-5 sm:pb-6", className)}>
      <SoftRule />
      <div className="flex w-full min-w-0 flex-col items-center py-3">
        {barcodeType === "qr" ? (
          <div
            className={cn(TICKET_GRAPHIC_WRAP_CLASS, "max-w-[150px]")}
          >
            <QRCodeCanvas
              value={barcodeValue}
              size={150}
              bgColor="#ffffff"
              bgRounded={true}
            />
          </div>
        ) : (
          <div className={cn(TICKET_GRAPHIC_WRAP_CLASS, "min-w-0 max-w-full overflow-hidden")}>
            <BarcodeCanvas
              value={barcodeValue}
              type={barcodeType === "datamatrix" ? "datamatrix" : "barcode"}
              showCaption={true}
              showGS1Badge={false}
            />
          </div>
        )}
      </div>
    </div>
  );
}
