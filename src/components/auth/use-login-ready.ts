"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const ready = () => true;
const pending = () => false;

// Keep the native form inert until React can handle its submit event.
export function useLoginReady() {
  return useSyncExternalStore(subscribe, ready, pending);
}
