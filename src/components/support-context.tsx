"use client";

import { useEffect, useState } from "react";

/** Guarda de onde a pessoa veio e o aparelho, para achar o problema mais rápido. */
export function SupportContext() {
  const [v, setV] = useState("");
  useEffect(() => {
    const from = document.referrer && document.referrer.startsWith(location.origin) ? document.referrer.slice(location.origin.length) : "";
    setV([from && `Tela: ${from}`, `${window.innerWidth}x${window.innerHeight}`, navigator.userAgent].filter(Boolean).join(" · ").slice(0, 500));
  }, []);
  return <input type="hidden" name="context" value={v} />;
}
