"use client";

import React, {
  useCallback,
  useEffect,
  useId,
  useRef,
} from "react";
import { createPortal } from "react-dom";

/**
 * Shared portal-based detail modal.
 *
 * Rendered through createPortal into #site-modal-root at the end of <body>,
 * so no parent transform/filter/overflow/content-visibility can trap it
 * below the fixed navbar. Provides: dark overlay over the whole viewport,
 * centered dialog with fixed header / scrolling body / optional fixed footer,
 * page scroll lock with scrollbar compensation, focus trap, Esc + backdrop
 * close, focus restore, inert page content, and z-index CSS variables.
 */

// ── Modal stack: shared scroll lock, inert siblings, Esc and Tab routing ──────

interface ModalStackEntry {
  id: symbol;
  onClose: () => void;
  dialog: () => HTMLElement | null;
}

const modalStack: ModalStackEntry[] = [];
let modalRoot: HTMLElement | null = null;
let scrollLockCount = 0;
let savedHtmlOverflow = "";
let savedBodyOverflow = "";
let savedBodyPaddingRight = "";
let inerted: HTMLElement[] = [];

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function getModalRoot(): HTMLElement {
  if (typeof document === "undefined") {
    throw new Error("DetailModal requires a browser environment");
  }
  if (!modalRoot) {
    modalRoot = document.getElementById("site-modal-root");
    if (!modalRoot) {
      modalRoot = document.createElement("div");
      modalRoot.id = "site-modal-root";
      document.body.appendChild(modalRoot);
    }
  }
  return modalRoot;
}

function lockPageScroll() {
  if (scrollLockCount > 0) {
    scrollLockCount += 1;
    return;
  }
  scrollLockCount = 1;
  const html = document.documentElement;
  const body = document.body;
  savedHtmlOverflow = html.style.overflow;
  savedBodyOverflow = body.style.overflow;
  savedBodyPaddingRight = body.style.paddingRight;

  // Compensate the scrollbar width so nothing shifts when it disappears.
  const scrollbarWidth = window.innerWidth - html.clientWidth;
  html.style.overflow = "hidden";
  body.style.overflow = "hidden";
  if (scrollbarWidth > 0) {
    body.style.paddingRight = `${scrollbarWidth}px`;
  }
}

function unlockPageScroll() {
  scrollLockCount = Math.max(0, scrollLockCount - 1);
  if (scrollLockCount > 0) return;
  document.documentElement.style.overflow = savedHtmlOverflow;
  document.body.style.overflow = savedBodyOverflow;
  document.body.style.paddingRight = savedBodyPaddingRight;
}

function inertPageContent() {
  const root = modalRoot;
  if (!root) return;
  inerted = [];
  Array.from(document.body.children).forEach((child) => {
    if (!(child instanceof HTMLElement)) return;
    if (child === root || child.id === "site-modal-root") return;
    if (/^(SCRIPT|STYLE|LINK|META|NOSCRIPT|TEMPLATE|NEXT-ROUTE-ANNOUNCER)$/.test(child.tagName)) return;
    child.setAttribute("inert", "");
    child.setAttribute("aria-hidden", "true");
    inerted.push(child);
  });
}

function restorePageContent() {
  inerted.forEach((el) => {
    el.removeAttribute("inert");
    el.removeAttribute("aria-hidden");
  });
  inerted = [];
}

function acquireModal(entry: ModalStackEntry) {
  modalStack.push(entry);
  if (modalStack.length === 1) {
    lockPageScroll();
    inertPageContent();
  }
}

function releaseModal(entry: ModalStackEntry) {
  const idx = modalStack.indexOf(entry);
  if (idx >= 0) modalStack.splice(idx, 1);
  if (modalStack.length === 0) {
    unlockPageScroll();
    restorePageContent();
  }
}

function topEntry(): ModalStackEntry | undefined {
  return modalStack[modalStack.length - 1];
}

// One global keydown routes Esc and Tab to the topmost modal only.
if (typeof window !== "undefined") {
  window.addEventListener("keydown", (event) => {
    const top = topEntry();
    if (!top) return;

    if (event.key === "Escape") {
      event.stopPropagation();
      top.onClose();
      return;
    }

    if (event.key === "Tab") {
      const dialog = top.dialog();
      if (!dialog) return;
      const focusables = Array.from(
        dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      ).filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (focusables.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (event.shiftKey && (active === first || active === dialog || !dialog.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    }
  });
}

// ── Component ─────────────────────────────────────────────────────────────────

export interface DetailModalProps {
  open: boolean;
  onClose: () => void;
  /** Accessible name source — rendered visibly in the default header. */
  title: string;
  /** Optional fallback aria-label (used for the bare variant). */
  ariaLabel?: string;
  /** Small leading visual in the default header (emoji, icon node). */
  icon?: React.ReactNode;
  /** Custom header body; replaces the default icon+title block. The close
      button is still rendered by the modal. */
  header?: React.ReactNode;
  /** Slim strip rendered at the very top of the card (e.g. accent bar). */
  topBar?: React.ReactNode;
  /** Fixed footer content (buttons etc.). Omit for no footer. */
  footer?: React.ReactNode;
  /** Scrollable body content. */
  children?: React.ReactNode;
  /** Extra classes for the dialog card (width via max-w-* recommended). */
  widthClass?: string;
  cardClassName?: string;
  bodyClassName?: string;
  /** Bare mode: no card chrome/header/footer — children fill the viewport
      (media lightboxes). Still portals, locks scroll, traps focus, Esc closes. */
  bare?: boolean;
  /** Overlay opacity/blur override. */
  overlayClassName?: string;
}

export const DetailModal: React.FC<DetailModalProps> = ({
  open,
  onClose,
  title,
  ariaLabel,
  icon,
  header,
  topBar,
  footer,
  children,
  widthClass = "max-w-2xl",
  cardClassName = "",
  bodyClassName = "",
  bare = false,
  overlayClassName = "bg-black/75 backdrop-blur-md",
}) => {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const restoreFocusRef = useRef<Element | null>(null);
  const entryRef = useRef<ModalStackEntry | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Register in the shared modal stack while open.
  useEffect(() => {
    if (!open || typeof document === "undefined") return;
    restoreFocusRef.current = document.activeElement;

    const entry: ModalStackEntry = {
      id: Symbol("detail-modal"),
      onClose: () => onCloseRef.current(),
      dialog: () => dialogRef.current,
    };
    entryRef.current = entry;
    acquireModal(entry);

    // Always open at the TOP of the modal, never a scrolled position.
    const bodyEl = bodyRef.current;
    if (bodyEl) bodyEl.scrollTop = 0;
    document.body.scrollTop = 0;
    if (document.documentElement) document.documentElement.scrollTop = 0;

    // Focus the dialog so screen readers announce the title; Tab cycles inside.
    const focusTimer = window.setTimeout(() => {
      dialogRef.current?.focus();
    }, 30);

    return () => {
      window.clearTimeout(focusTimer);
      releaseModal(entry);
      entryRef.current = null;
      const prev = restoreFocusRef.current;
      if (prev instanceof HTMLElement && document.contains(prev)) {
        prev.focus();
      }
      restoreFocusRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleBackdropClick = useCallback(
    (event: React.MouseEvent) => {
      if (event.target === event.currentTarget) onClose();
    },
    [onClose]
  );

  if (!open || typeof document === "undefined") return null;

  const dialog = bare ? (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel || title}
      tabIndex={-1}
      className="dm-dialog fixed inset-0 z-[var(--z-modal)] flex flex-col overflow-hidden outline-hidden"
    >
      {children}
    </div>
  ) : (
    <div className="pointer-events-none fixed inset-0 z-[var(--z-modal)] flex items-center justify-center p-4 sm:p-6">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`dm-dialog pointer-events-auto relative flex max-h-[calc(100dvh-32px)] w-full ${widthClass} max-w-full flex-col overflow-hidden rounded-3xl border border-border/70 bg-white shadow-2xl outline-hidden dark:border-dark_border dark:bg-darklight max-sm:h-[100dvh] max-sm:max-h-[100dvh] max-sm:rounded-none ${cardClassName}`}
        style={{
          paddingTop: "env(safe-area-inset-top)",
          paddingBottom: "env(safe-area-inset-bottom)",
        }}
      >
        {topBar}

        {/* Fixed header */}
        <div className="flex shrink-0 items-start gap-4 border-b border-border/60 p-5 pr-14 sm:p-6 sm:pr-16 dark:border-dark_border/60">
          {header ?? (
            <div className="flex min-w-0 flex-1 items-start gap-3.5">
              {icon != null && (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-2xl dark:bg-primary/15">
                  {icon}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h2
                  id={titleId}
                  className="text-xl leading-snug font-extrabold text-dark dark:text-white sm:text-2xl"
                >
                  {title}
                </h2>
              </div>
            </div>
          )}
          {header != null && (
            <span id={titleId} className="sr-only">
              {title}
            </span>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="absolute top-4 right-4 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-gray-100 text-base font-bold text-gray-500 transition hover:bg-gray-200 hover:text-dark focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-hidden dark:bg-darkmode dark:text-gray-400 dark:hover:bg-dark_border dark:hover:text-white sm:top-5 sm:right-5"
          >
            ✕
          </button>
        </div>

        {/* Scrollable body — scrolls inside the modal only */}
        <div
          ref={bodyRef}
          className={`min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 sm:p-6 ${bodyClassName}`}
        >
          {children}
        </div>

        {/* Fixed footer */}
        {footer != null && (
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-border/60 bg-gray-50/80 p-4 dark:border-dark_border/60 dark:bg-darkmode/60 sm:px-6">
            {footer}
          </div>
        )}
      </div>
    </div>
  );

  return createPortal(
    <>
      {/* Overlay covers the whole viewport including the navbar */}
      <div
        className={`dm-overlay fixed inset-0 z-[var(--z-overlay)] ${overlayClassName}`}
        onClick={handleBackdropClick}
        aria-hidden="true"
      />
      {dialog}
    </>,
    getModalRoot()
  );
};

export default DetailModal;
