"use client";
import { useId, type KeyboardEvent } from "react";
// Local tabs after the W3C APG Tabs pattern, with automatic activation:
// one tab stop for the list, Left/Right travel and select (wrapping),
// Home/End jump, a disabled tab is skipped. The panel is one element whose
// content follows the selected tab and which names it. Selection goes
// through a real click, so a key sounds and behaves like a press.
export function useTabs<T extends string>(
  selected: T,
  select: (id: T) => void,
) {
  const base = useId(),
    tabId = (id: string) => `${base}tab-${id}`,
    panelId = `${base}panel`;
  return {
    list: {
      role: "tablist" as const,
      onKeyDown(e: KeyboardEvent<HTMLElement>) {
        const tabs = [
            ...e.currentTarget.querySelectorAll<HTMLButtonElement>(
              '[role="tab"]:not(:disabled)',
            ),
          ],
          at = tabs.indexOf(e.target as HTMLButtonElement);
        if (at < 0) return;
        const to = (
          {
            ArrowRight: at + 1,
            ArrowLeft: at - 1,
            Home: 0,
            End: tabs.length - 1,
          } as Record<string, number>
        )[e.key];
        if (to === undefined) return;
        e.preventDefault();
        const tab = tabs[(to + tabs.length) % tabs.length];
        tab.focus();
        if (tab.getAttribute("aria-selected") !== "true") tab.click();
      },
    },
    tab: (id: T) => ({
      role: "tab" as const,
      id: tabId(id),
      "aria-selected": selected === id,
      "aria-controls": selected === id ? panelId : undefined,
      tabIndex: selected === id ? 0 : -1,
      onClick: () => select(id),
    }),
    panel: {
      role: "tabpanel" as const,
      id: panelId,
      "aria-labelledby": tabId(selected),
      tabIndex: 0,
    },
  };
}
