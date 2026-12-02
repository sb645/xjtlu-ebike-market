"use client";

import { useEffect, useRef } from "react";
import { apiFetch } from "@/lib/api/client";

/**
 * Fire-and-forget view beacon. Posts once per mounted vehicle (the ref guard
 * also absorbs React Strict Mode's double effect in development). Failures and
 * 401s are swallowed so analytics can never interrupt browsing; de-duplication
 * and self-view exclusion are enforced server-side.
 */
export function ViewTracker({ vehicleId }: { vehicleId: string }) {
  const sentFor = useRef<string | null>(null);

  useEffect(() => {
    if (sentFor.current === vehicleId) return;
    sentFor.current = vehicleId;

    apiFetch<{ recorded: boolean }>("/api/v1/events/view", {
      method: "POST",
      body: { vehicleId },
      redirectOnUnauthorized: false,
      keepalive: true,
    }).catch(() => {
      // Intentionally silent: a missed view event must not affect the page.
    });
  }, [vehicleId]);

  return null;
}
