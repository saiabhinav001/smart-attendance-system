"use client";

import { useEffect, useRef, useState } from "react";

type PollState<T> = { data: T | null; error: boolean; loading: boolean };

/**
 * Run an async fetcher immediately, then on a fixed interval. Drives the
 * rotating QR refresh. Set `enabled` to false to pause polling.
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

  useEffect(() => {
    if (!enabled) return;
    let active = true;

    const run = async () => {
      try {
        const data = await saved.current();
        if (active) setState({ data, error: false, loading: false });
      } catch {
        if (active) setState((s) => ({ ...s, error: true, loading: false }));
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
