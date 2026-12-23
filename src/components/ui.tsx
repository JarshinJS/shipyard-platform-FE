"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // Next.js keeps visited pages in the DOM, so ids must be unique and open dialogs must close on leave.
  const titleId = useId();
  useLayoutEffect(() => {
    const d = ref.current;
    return () => d?.close();
  }, []);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="modal"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      aria-labelledby={titleId}
    >
      <div className="modal-body">
        <h2 id={titleId}>{title}</h2>
        {description && <p className="muted">{description}</p>}
        {children}
      </div>
    </dialog>
  );
}

/** Asks before an action with consequences. Shows the error and stays open if `onConfirm` returns one. */
export function ConfirmDialog({
  open,
  onClose,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  danger = false,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  /** Resolves to an error message, or null on success. The dialog then closes. */
  onConfirm: () => Promise<string | null>;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const close = () => {
    setError(null);
    onClose();
  };
  async function confirm() {
    setPending(true);
    setError(null);
    const failure = await onConfirm().catch((e: unknown) => (e instanceof Error ? e.message : "Something went wrong."));
    setPending(false);
    if (failure) setError(failure);
    else close();
  }
  return (
    <Modal open={open} onClose={close} title={title} description={description}>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="form-actions confirm-actions">
        <button type="button" className="btn btn-ghost" onClick={close}>{cancelLabel}</button>
        <button type="button" className={`btn ${danger ? "btn-danger" : "btn-primary"}`} onClick={() => void confirm()} disabled={pending}>
          {pending ? "Working…" : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-icon" aria-hidden>
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
          <path d="M3 17h18l-2 4H5l-2-4Z" />
          <path d="M12 3v11M12 3l5 6h-5M12 3 7 9h5" />
        </svg>
      </div>
      <h3>{title}</h3>
      {children && <p className="muted">{children}</p>}
      {action}
    </div>
  );
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="banner banner-error" role="alert">
      <span>{message}</span>
      {onRetry && (
        <button className="btn btn-ghost btn-sm" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}

export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="stack" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton" />
      ))}
    </div>
  );
}

export function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm mono"
      title={`Copy ${value}`}
      onClick={(e) => {
        void navigator.clipboard.writeText(value);
        const b = e.currentTarget;
        const prev = b.textContent;
        b.textContent = "Copied";
        setTimeout(() => (b.textContent = prev), 1200);
      }}
    >
      {label}
    </button>
  );
}
