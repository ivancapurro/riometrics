"use client";

import { type MouseEvent, useEffect, useRef, useState } from "react";

import { artCalendarDate } from "../lib/art-time";
import { defaultNow } from "../lib/browser-defaults";
import { upstreamGaugeOf } from "../lib/cities";
import {
  DEFAULT_CITY_SLUG,
  FORECAST_TITLE,
  HISTORY_TITLE,
  PAST_DAY_DATE_LABEL,
  PREFECTURA_HISTORY_TITLE,
  RAIN_TITLE,
  SATELLITE_TITLE,
  SOURCES_TITLE,
  UPSTREAM_STRIP_TITLE,
  UPSTREAM_TITLE_LEAD,
} from "../lib/constants";
import { isPrefecturaAllowlistedCity } from "../lib/prefectura";
import type { City } from "../lib/types";
import { upstreamStationSlugs } from "../lib/upstream-stations";
import { comparisonHeading } from "../lib/year-comparison-copy";

const ESCAPE_KEY = "Escape";
const DISMISS_EVENTS = ["keydown", "pointerdown"] as const;
const MENU_PANEL_ID = "mobile-nav-panel";
const MENU_NAV_LABEL = "Secciones de la página";
const MENU_OPEN_LABEL = "Ir a una sección";
const MENU_CLOSE_LABEL = "Cerrar menú de secciones";
const MENU_BUTTON_TEXT = "Secciones";
const LECTURA_ACTUAL_LABEL = "Lectura actual";
const EL_NINO_NAV_LABEL = "El Niño";
const PEAKS_NAV_LABEL = "Picos anuales del INA (Inst. Nacional del Agua)";

type MenuState = "open" | "closed";

export type MobileNavItem = {
  id: string;
  label: string;
};

export type MobileNavProps = {
  city: City;
  day: string | null;
  hasEnso: boolean;
  hasSatellite: boolean;
  now?: () => Date;
};

export function MobileNav(props: MobileNavProps) {
  const [state, setState] = useState<MenuState>("closed");
  const rootRef = useRef<HTMLElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const items = buildNavItems(props);
  useMenuDismiss({ state, rootRef, buttonRef, onClose: () => setState("closed") });
  return (
    <nav className="mobile-nav" aria-label={MENU_NAV_LABEL} data-testid="mobile-nav" ref={rootRef}>
      <div className="mobile-nav-bar">
        <ToggleButton
          state={state}
          buttonRef={buttonRef}
          onToggle={() => setState((current) => (current === "open" ? "closed" : "open"))}
        />
      </div>
      {state === "open" ? (
        <NavPanel items={items} onSelect={(id) => selectSection(id, () => setState("closed"))} />
      ) : null}
    </nav>
  );
}

type DismissBindings = {
  state: MenuState;
  rootRef: { current: HTMLElement | null };
  buttonRef: { current: HTMLButtonElement | null };
  onClose: () => void;
};

function useMenuDismiss(bindings: DismissBindings): void {
  useEffect(() => {
    if (bindings.state === "closed") {
      return undefined;
    }
    const onDocumentEvent = (event: Event): void => {
      handleDocumentDismiss(event, {
        root: bindings.rootRef.current,
        button: bindings.buttonRef.current,
        onClose: bindings.onClose,
      });
    };
    for (const type of DISMISS_EVENTS) {
      document.addEventListener(type, onDocumentEvent);
    }
    return () => {
      for (const type of DISMISS_EVENTS) {
        document.removeEventListener(type, onDocumentEvent);
      }
    };
  }, [bindings]);
}

type DismissTargets = {
  root: HTMLElement | null;
  button: HTMLButtonElement | null;
  onClose: () => void;
};

function handleDocumentDismiss(event: Event, targets: DismissTargets): void {
  const { root, button, onClose } = targets;
  if (event instanceof KeyboardEvent && event.key === ESCAPE_KEY) {
    onClose();
    button?.focus();
    return;
  }
  if (root !== null && event.target instanceof Node && !root.contains(event.target)) {
    onClose();
  }
}

function ToggleButton(props: {
  state: MenuState;
  buttonRef: { current: HTMLButtonElement | null };
  onToggle: () => void;
}) {
  const isOpen = props.state === "open";
  return (
    <button
      ref={props.buttonRef}
      type="button"
      className="mobile-nav-toggle"
      aria-expanded={isOpen}
      aria-controls={MENU_PANEL_ID}
      aria-label={isOpen ? MENU_CLOSE_LABEL : MENU_OPEN_LABEL}
      data-testid="mobile-nav-toggle"
      onClick={props.onToggle}
    >
      <HamburgerIcon />
      <span className="mobile-nav-toggle-text">{MENU_BUTTON_TEXT}</span>
    </button>
  );
}

function HamburgerIcon() {
  return (
    <span className="mobile-nav-icon" aria-hidden="true">
      <span className="mobile-nav-line" />
      <span className="mobile-nav-line" />
      <span className="mobile-nav-line" />
    </span>
  );
}

function NavPanel(props: { items: readonly MobileNavItem[]; onSelect: (id: string) => void }) {
  return (
    <div id={MENU_PANEL_ID} className="mobile-nav-panel" data-testid="mobile-nav-panel">
      <ul className="mobile-nav-list">
        {props.items.map((item) => (
          <li key={item.id} className="mobile-nav-item">
            <a
              className="mobile-nav-link"
              href={`#${item.id}`}
              onClick={(event) => onAnchorClick(event, item.id, props.onSelect)}
            >
              {item.label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

function onAnchorClick(
  event: MouseEvent<HTMLAnchorElement>,
  id: string,
  onSelect: (targetId: string) => void,
): void {
  event.preventDefault();
  onSelect(id);
}

function selectSection(id: string, closeMenu: () => void): void {
  closeMenu();
  const target = document.getElementById(id);
  if (target !== null && typeof target.scrollIntoView === "function") {
    target.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
  }
}

function scrollBehavior(): ScrollBehavior {
  if (typeof window.matchMedia !== "function") {
    return "smooth";
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}

function buildNavItems(props: MobileNavProps): MobileNavItem[] {
  return [
    ...stripNavItem(props),
    { id: "lectura-actual", label: LECTURA_ACTUAL_LABEL },
    { id: "river-history-title", label: HISTORY_TITLE },
    ...upstreamNavItem(props),
    { id: "past-day-label", label: PAST_DAY_DATE_LABEL },
    ...prefecturaNavItem(props),
    { id: "river-forecast-title", label: FORECAST_TITLE },
    ...comparisonNavItems(props),
    { id: "rain-forecast-title", label: RAIN_TITLE },
    ...(props.hasSatellite ? [{ id: "satellite-card-title", label: SATELLITE_TITLE }] : []),
    ...(props.hasEnso ? [{ id: "enso-card-title", label: EL_NINO_NAV_LABEL }] : []),
    { id: "sources-title", label: SOURCES_TITLE },
  ];
}

function stripNavItem(props: MobileNavProps): MobileNavItem[] {
  if (upstreamStationSlugs(props.city.slug).length === 0) {
    return [];
  }
  return [{ id: "upstream-strip-title", label: UPSTREAM_STRIP_TITLE }];
}

function upstreamNavItem(props: MobileNavProps): MobileNavItem[] {
  const upstream = upstreamGaugeOf(props.city);
  if (upstream === null) {
    return [];
  }
  return [{ id: "river-upstream-title", label: `${UPSTREAM_TITLE_LEAD} ${upstream.name}` }];
}

function prefecturaNavItem(props: MobileNavProps): MobileNavItem[] {
  if (!isPrefecturaAllowlistedCity(props.city.slug)) {
    return [];
  }
  return [{ id: "prefectura-history-title", label: PREFECTURA_HISTORY_TITLE }];
}

function comparisonNavItems(props: MobileNavProps): MobileNavItem[] {
  if (props.city.slug !== DEFAULT_CITY_SLUG) {
    return [];
  }
  return [
    { id: "river-comparison-title", label: comparisonLabel(props) },
    { id: "river-peaks-title", label: PEAKS_NAV_LABEL },
  ];
}

function comparisonLabel(props: MobileNavProps): string {
  return comparisonHeading(props.day, artCalendarDate((props.now ?? defaultNow)()));
}
