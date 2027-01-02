import { useCallback, useEffect, useState } from "react";
import { listCoffees } from "./api.js";

const INITIAL = { status: "loading", items: [], nextCursor: null, error: null, refreshing: false, loadingMore: false };

export function useCoffees(token) {
  const [state, setState] = useState(INITIAL);

  // Fetches page one. Callers set the loading/refreshing flag first.
  const fetchFirst = useCallback(async () => {
    try {
      const { items = [], nextCursor = null } = await listCoffees(token);
      setState({ ...INITIAL, status: "ready", items, nextCursor });
    } catch (error) {
      setState((s) => (s.status === "ready" ? { ...s, refreshing: false, error } : { ...INITIAL, status: "error", error }));
    }
  }, [token]);

  const refresh = useCallback(() => {
    setState((s) => (s.status === "ready" ? { ...s, refreshing: true } : { ...INITIAL }));
    return fetchFirst();
  }, [fetchFirst]);

  const loadMore = useCallback(async () => {
    const { nextCursor: cursor } = state;
    if (!cursor) return;
    setState((s) => ({ ...s, loadingMore: true }));
    try {
      const { items = [], nextCursor = null } = await listCoffees(token, cursor);
      setState((s) => ({ ...s, items: [...s.items, ...items], nextCursor, loadingMore: false, error: null }));
    } catch (error) {
      setState((s) => ({ ...s, loadingMore: false, error }));
    }
  }, [state, token]);

  useEffect(() => {
    let active = true;
    listCoffees(token).then(
      ({ items = [], nextCursor = null }) => active && setState({ ...INITIAL, status: "ready", items, nextCursor }),
      (error) => active && setState({ ...INITIAL, status: "error", error }),
    );
    return () => {
      active = false;
    };
  }, [token]);

  return { ...state, refresh, loadMore };
}
