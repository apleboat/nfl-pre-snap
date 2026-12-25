"use client";

import { useEffect, useState } from "react";

const apiUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");

export default function EngineStatus() {
  const [status, setStatus] = useState("Checking engine connection…");

  useEffect(() => {
    if (!apiUrl) return;

    const controller = new AbortController();

    async function checkEngine() {
      try {
        const response = await fetch(`${apiUrl}/api/ping`, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        setStatus("Engine connected.");
      } catch {
        if (!controller.signal.aborted) setStatus("Engine unavailable.");
      }
    }

    void checkEngine();
    return () => controller.abort();
  }, []);

  return (
    <p role="status" className="mt-8 text-sm text-stone-600">
      {apiUrl ? status : "Set NEXT_PUBLIC_API_URL to connect the engine."}
    </p>
  );
}
