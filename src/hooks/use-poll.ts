"use client";

import { useEffect, useRef, useState } from "react";

type PollState<T> = { data: T | null; error: boolean; loading: boolean };

/**
 * Run an async fetcher immediately, then on a fixed interval.
 *
 * Stability rules (prevent the faculty "Reconnecting" flicker):
 *  - `data` is sticky: a failed poll keeps the last good value instead of
 *    clearing it, so the UI never flashes empty between ticks.
 *  - `error` is only raised after 2 consecutive failures, so a single transient
 *    blip (cold start, momentary DB contention) doesn't flip the live indicator.
 *  - `loading` is true only until the first settle.
 */
export function usePoll<T>(
  fetcher: () => Promise<T>,
  intervalMs: number,
  enabled = true,
): PollState<T> {
  const [state, setState] = useState<PollState<T>>({
    data: null,
    error: false,
    loading: true,
  });
  const saved = useRef(fetcher);
  saved.current = fetcher;
  const failures = useRef(0);

  useEffect(() => {
    if (!enabled) return;
    let active = true;

    const run = async () => {
      try {
        const data = await saved.current();
        if (!active) return;
        failures.current = 0;
        setState({ data, error: false, loading: false });
      } catch {
        if (!active) return;
        failures.current += 1;
        // Keep stale data; only surface error after repeated failures.
        setState((s) => ({
          data: s.data,
          loading: false,
          error: failures.current >= 2,
        }));
      }
    };

    run();
    const id = setInterval(run, intervalMs);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [intervalMs, enabled]);

  return state;
}
