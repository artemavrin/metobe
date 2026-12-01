"use client";

import { useEffect } from "react";

/**
 * Feeds the pointer's position to every card marked data-spot, so the light in site.css follows it. Mice only: on a
 * touch screen there is no hover to light anything.
 */
export const Spotlights = () => {
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      return;
    }
    const cards = [...document.querySelectorAll<HTMLElement>("[data-spot]")];
    const move = (event: PointerEvent) => {
      const card = event.currentTarget as HTMLElement;
      const box = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${event.clientX - box.left}px`);
      card.style.setProperty("--my", `${event.clientY - box.top}px`);
    };
    for (const card of cards) {
      card.addEventListener("pointermove", move);
    }
    return () => {
      for (const card of cards) {
        card.removeEventListener("pointermove", move);
      }
    };
  }, []);
  return null;
};
