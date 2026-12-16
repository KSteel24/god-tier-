"use client";
import { useEffect } from "react";

/** Registriert den Service Worker nur in Produktion (im Dev stört er Hot Reload). */
export default function RegisterSW() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register(process.env.NEXT_PUBLIC_MODE === "local" ? "/sw.js?local=1" : "/sw.js", { scope: "/" }).catch(() => undefined);
    }
  }, []);
  return null;
}
