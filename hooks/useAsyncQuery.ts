import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react';

export type AsyncQueryState<T> = {
  data: T;
  loading: boolean;
  error: Error | null;
  refreshing: boolean;
  reload: () => Promise<void>;
  refresh: () => Promise<void>;
};

export type UseAsyncQueryOptions<T> = {
  initialData?: T;
  enabled?: boolean;
};

function toError(err: unknown): Error {
  return err instanceof Error ? err : new Error(String(err));
}

export function useAsyncQuery<T>(
  queryFn: () => Promise<T>,
  deps: DependencyList,
  options: UseAsyncQueryOptions<T> & { initialData: T }
): AsyncQueryState<T>;
export function useAsyncQuery<T>(
  queryFn: () => Promise<T>,
  deps?: DependencyList,
  options?: UseAsyncQueryOptions<T>
): AsyncQueryState<T | undefined>;
export function useAsyncQuery<T>(
  queryFn: () => Promise<T>,
  deps: DependencyList = [],
  options?: UseAsyncQueryOptions<T>
): AsyncQueryState<T | undefined> {
  const enabled = options?.enabled ?? true;
  const [data, setData] = useState<T | undefined>(options?.initialData);
  const [loading, setLoading] = useState<boolean>(enabled);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<Error | null>(null);

  const queryFnRef = useRef(queryFn);
  queryFnRef.current = queryFn;

  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestIdRef.current += 1;
    };
  }, []);

  const execute = useCallback(async (isRefresh: boolean) => {
    const requestId = ++requestIdRef.current;

    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const result = await queryFnRef.current();
      if (mountedRef.current && requestId === requestIdRef.current) {
        setData(result);
      }
    } catch (err) {
      if (mountedRef.current && requestId === requestIdRef.current) {
        setError(toError(err));
      }
    } finally {
      if (mountedRef.current && requestId === requestIdRef.current) {
        if (isRefresh) {
          setRefreshing(false);
        } else {
          setLoading(false);
        }
      }
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      requestIdRef.current += 1;
      setLoading(false);
      setRefreshing(false);
      return;
    }
    void execute(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, execute, ...deps]);

  const reload = useCallback(() => execute(false), [execute]);
  const refresh = useCallback(() => execute(true), [execute]);

  return { data, loading, error, refreshing, reload, refresh };
}
