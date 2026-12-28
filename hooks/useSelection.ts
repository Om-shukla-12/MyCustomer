import { useCallback, useMemo, useState } from 'react';

export function useSelection() {
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(() => new Set());

  const enter = useCallback(() => {
    setSelectionMode(true);
  }, []);

  const exit = useCallback(() => {
    setSelectionMode(false);
    setSelectedIds(new Set());
  }, []);

  const toggle = useCallback((id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  return useMemo(
    () => ({
      selectionMode,
      selectedIds,
      count: selectedIds.size,
      enter,
      exit,
      toggle,
    }),
    [selectionMode, selectedIds, enter, exit, toggle]
  );
}
