import { useCallback, useEffect, useRef, useState } from 'react';

/** index is the stable position in the full, unfiltered list. Null means not probeable. */
export type XrayBulkProbeRow = Readonly<{ index: number; profile: string | null }>;
export type XrayBulkProbeResult =
  | { status: 'pending' | 'failure' | 'unsupported' | 'cancelled' }
  | { status: 'success'; latencyMs: number };
export type XrayBulkProbeFn = (profiles: string[], options: string) => Promise<number[]>;

type ProbeState = {
  results: Readonly<Record<number, XrayBulkProbeResult>>;
  progress: Readonly<{ completed: number; total: number }>;
  running: boolean;
  cancelling: boolean;
};

const INITIAL_STATE: ProbeState = {
  results: {},
  progress: { completed: 0, total: 0 },
  running: false,
  cancelling: false,
};
const BATCH_SIZE = 5;

type ProbeRun = { cancelled: boolean };

export function useXrayBulkProbe(probe?: XrayBulkProbeFn | null) {
  const [state, setState] = useState<ProbeState>(INITIAL_STATE);
  const mounted = useRef(true);
  const active = useRef<ProbeRun | null>(null);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (active.current) active.current.cancelled = true;
      active.current = null;
    };
  }, []);

  const cancel = useCallback(() => {
    const run = active.current;
    if (!mounted.current || !run || run.cancelled) return;
    run.cancelled = true;
    // Already-started native work may still be settling. Start remains locked
    // until it returns, and its values are ignored.
    setState(current => {
      const results = { ...current.results };
      for (const index of Object.keys(results)) {
        const key = Number(index);
        if (results[key].status === 'pending') results[key] = { status: 'cancelled' };
      }
      return { ...current, results, cancelling: true };
    });
  }, []);

  const start = useCallback(async (rows: readonly XrayBulkProbeRow[], options: string) => {
    if (!mounted.current || active.current) return;
    const run: ProbeRun = { cancelled: false };
    active.current = run;

    const pending: Array<{ index: number; profile: string }> = [];
    let completed = 0;
    const results: Record<number, XrayBulkProbeResult> = {};
    let total = 0;
    for (const { index, profile } of rows) {
      // Ignore duplicate or invalid keys instead of allowing ambiguous responses.
      if (!Number.isSafeInteger(index) || index < 0 || index in results) continue;
      total += 1;
      if (!probe || !profile?.trim()) {
        results[index] = { status: 'unsupported' };
        completed += 1;
      } else {
        results[index] = { status: 'pending' };
        pending.push({ index, profile });
      }
    }

    setState({ results, progress: { completed, total }, running: pending.length > 0, cancelling: false });

    try {
      if (!probe) return;
      for (let offset = 0; offset < pending.length; offset += BATCH_SIZE) {
        if (!mounted.current || active.current !== run || run.cancelled) break;
        const batch = pending.slice(offset, offset + BATCH_SIZE);
        let delays: number[] | null = null;
        try {
          const values = await probe(batch.map(row => row.profile), options);
          if (Array.isArray(values)) delays = values;
        } catch {
          // Native errors may expose config materials. Report failure only.
        }
        if (!mounted.current || active.current !== run || run.cancelled) break;

        const update: Record<number, XrayBulkProbeResult> = {};
        batch.forEach((row, i) => {
          const latencyMs = delays?.[i];
          update[row.index] = typeof latencyMs === 'number' && Number.isFinite(latencyMs) && latencyMs >= 0
            ? { status: 'success', latencyMs }
            : { status: 'failure' };
        });
        completed += batch.length;
        const progress = { completed, total };
        setState(current => ({ ...current, results: { ...current.results, ...update }, progress }));
      }
    } finally {
      if (active.current === run) {
        active.current = null;
        if (mounted.current) setState(current => ({ ...current, running: false, cancelling: false }));
      }
    }
  }, [probe]);

  return { ...state, start, cancel };
}
