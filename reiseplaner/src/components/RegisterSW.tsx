"use client";
import { useEffect } from "react";
import { BASE } from "@/lib/base.ts";

/** Registriert den Service Worker nur in Produktion (im Dev stört er Hot Reload). */
export default function RegisterSW() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register(process.env.NEXT_PUBLIC_MODE === "local" ? `${BASE}/sw.js?local=1` : "/sw.js", { scope: `${BASE}/` }).catch(() => undefined);
    }
  }, []);
  return null;
}
