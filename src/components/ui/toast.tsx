"use client";

import * as React from "react";
import { motion, AnimatePresence } from "motion/react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  type?: "success" | "danger" | "info";
  onClick?: () => void;
}

interface ToastContextType {
  toast: (toast: Omit<ToastMessage, "id">) => void;
}

const ToastContext = React.createContext<ToastContextType>({
  toast: () => {},
});

export function useToast() {
  return React.useContext(ToastContext);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<ToastMessage[]>([]);

  const toast = React.useCallback(
    ({
      title,
      description,
      type = "info",
      onClick,
    }: Omit<ToastMessage, "id">) => {
      const id = Math.random().toString(36).substring(2, 9);
      setToasts((prev) => [...prev, { id, title, description, type, onClick }]);

      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="pointer-events-none fixed right-4 bottom-16 z-50 flex w-full max-w-sm flex-col gap-2 sm:right-6 sm:bottom-6">
        <AnimatePresence>
          {toasts.map((t) => {
            const Icon =
              t.type === "success"
                ? CheckCircle2
                : t.type === "danger"
                  ? AlertCircle
                  : Info;
            const iconColor =
              t.type === "success"
                ? "text-success"
                : t.type === "danger"
                  ? "text-danger"
                  : "text-primary";

            const stripeColor =
              t.type === "success"
                ? "border-l-[3px] border-l-success"
                : t.type === "danger"
                  ? "border-l-[3px] border-l-danger"
                  : "border-l-[3px] border-l-brand-orange";

            return (
              <motion.div
                key={t.id}
                initial={{ opacity: 0, y: 16, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{
                  opacity: 0,
                  scale: 0.95,
                  transition: { duration: 0.15 },
                }}
                onClick={() => {
                  if (t.onClick) {
                    t.onClick();
                    removeToast(t.id);
                  }
                }}
                className={cn(
                  "border-border bg-elevated text-text pointer-events-auto flex items-start gap-3 rounded-none border p-3.5 shadow-2xl",
                  stripeColor,
                  t.onClick &&
                    "hover:border-primary/50 cursor-pointer transition-colors"
                )}
              >
                <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", iconColor)} />
                <div className="flex-1 space-y-0.5">
                  <h4 className="text-xs font-semibold">{t.title}</h4>
                  {t.description && (
                    <p className="text-text-secondary text-[11px]">
                      {t.description}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeToast(t.id);
                  }}
                  className="text-muted hover:text-text cursor-pointer rounded-none p-0.5"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}
