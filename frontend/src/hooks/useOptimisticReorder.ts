import { useCallback, useRef, useState } from 'react';

/**
 * Instant arrow reordering: the new order shows right away while the save runs in
 * the background. Saves are sent one after another (so the server ends on the last
 * order the user clicked) and only the response of the final one is applied.
 * On failure the override is dropped, falling back to the last server state.
 */
export function useOptimisticReorder<T extends { id: string }, R>(
  save: (ids: string[]) => Promise<R>,
  onSaved: (result: R) => void,
  onError: (e: unknown) => void,
) {
  const [override, setOverride] = useState<T[] | null>(null);
  const tail = useRef<Promise<unknown>>(Promise.resolve());
  const pending = useRef(0);

  const move = useCallback(
    (items: T[], index: number, delta: number) => {
      const target = index + delta;
      if (target < 0 || target >= items.length) return;
      const next = [...items];
      [next[index], next[target]] = [next[target], next[index]];
      setOverride(next);

      const ids = next.map((i) => i.id);
      pending.current++;
      const task = tail.current.then(() => save(ids));
      tail.current = task.catch(() => undefined);
      task.then(
        (result) => {
          if (--pending.current === 0) {
            onSaved(result);
            setOverride(null);
          }
        },
        (e) => {
          pending.current--;
          setOverride(null);
          onError(e);
        },
      );
    },
    [save, onSaved, onError],
  );

  return { override, move };
}
