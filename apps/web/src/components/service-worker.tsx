"use client";

import { useEffect } from "react";

export function ServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    // Registering in dev would cache the dev server's output and confuse HMR.
    if (process.env.NODE_ENV !== "production") return;

    navigator.serviceWorker.register("/sw.js").catch(() => {
      // An unavailable service worker only costs offline support.
    });
  }, []);

  return null;
}
