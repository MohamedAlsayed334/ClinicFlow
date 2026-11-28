import { useCallback, useEffect, useState } from "react";
import { ApiError } from "../api/client";
import { ar } from "../content/ar";

interface AsyncQueryState<T> {
  resolvedKey: string | null;
  data: T | null;
  error: ApiError | null;
}

export interface AsyncQueryResult<T> {
  data: T | null;
  loading: boolean;
  error: ApiError | null;
  retry: () => void;
}

function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) {
    return err;
  }
  return new ApiError(0, "UNKNOWN_ERROR", ar.common.unexpectedError);
}

export function useAsyncQuery<T>(
  queryKey: string,
  fetcher: () => Promise<T>,
): AsyncQueryResult<T> {
  const [retryCount, setRetryCount] = useState(0);
  const [state, setState] = useState<AsyncQueryState<T>>({
    resolvedKey: null,
    data: null,
    error: null,
  });

  const activeKey = `${queryKey}::${retryCount}`;

  useEffect(() => {
    let cancelled = false;
    fetcher()
      .then((data) => {
        if (!cancelled) {
          setState({ resolvedKey: activeKey, data, error: null });
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setState({
            resolvedKey: activeKey,
            data: null,
            error: toApiError(err),
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeKey, fetcher]);

  const retry = useCallback(() => {
    setRetryCount((prev) => prev + 1);
  }, []);

  const isResolved = state.resolvedKey === activeKey;

  return {
    data: isResolved ? state.data : null,
    loading: !isResolved,
    error: isResolved ? state.error : null,
    retry,
  };
}
