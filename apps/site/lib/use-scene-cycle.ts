"use client";

import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";

// The four scenes of the product taking turns: by themselves while the stage is on screen, stopping for good the moment
// a person picks one, holding while the pointer or focus is inside, and never starting for anyone who asked the system
// for less motion. Shared by every first screen that plays the scenes, so each behaves the same.

export const SHOW_MS = 7000;

export const useSceneCycle = (count: number) => {
  const [active, setActive] = useState(0);
  const [onScreen, setOnScreen] = useState(false);
  const [engaged, setEngaged] = useState(false);
  const [stopped, setStopped] = useState(false);
  // Until the system answers, assume the careful setting: nothing plays before we know it may.
  const [calm, setCalm] = useState(true);
  const stage = useRef<HTMLDivElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setCalm(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const node = stage.current;
    if (!node) {
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setOnScreen(Boolean(entry?.isIntersecting)),
      { threshold: 0.25 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const running = onScreen && !engaged && !stopped && !calm;
  useEffect(() => {
    if (!running) {
      return;
    }
    const timer = setInterval(() => setActive((i) => (i + 1) % count), SHOW_MS);
    return () => clearInterval(timer);
  }, [running, count]);

  const pick = (index: number) => {
    setActive(index);
    setStopped(true);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const last = count - 1;
    const keys: Record<string, number> = {
      ArrowLeft: active === 0 ? last : active - 1,
      ArrowRight: active === last ? 0 : active + 1,
      End: last,
      Home: 0,
    };
    const next = keys[event.key];
    if (next === undefined) {
      return;
    }
    event.preventDefault();
    pick(next);
    tabs.current[next]?.focus();
  };

  /** Everything a scene tab needs but its `type="button"`: the tab role, roving focus, the arrow keys. */
  const tabProps = (index: number, panel: string, id: string) => ({
    "aria-controls": panel,
    "aria-selected": index === active,
    id,
    onClick: () => pick(index),
    onKeyDown,
    ref: (node: HTMLButtonElement | null) => {
      tabs.current[index] = node;
    },
    role: "tab" as const,
    tabIndex: index === active ? 0 : -1,
  });

  /** For the stage around tabs and window: it watches visibility and holds the show while a person is inside. */
  const stageProps = {
    onBlur: () => setEngaged(false),
    onFocus: () => setEngaged(true),
    onPointerEnter: () => setEngaged(true),
    onPointerLeave: () => setEngaged(false),
    ref: stage,
  };

  return {
    active,
    calm,
    running,
    stageProps,
    stopped,
    tabProps,
    toggle: () => setStopped((v) => !v),
  };
};
