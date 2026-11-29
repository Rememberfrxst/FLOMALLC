import { useEffect, useMemo, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { api, mapApiProduct } from "@/services/api";
import type { Product } from "@/constants/data";

const pageSize = 20;

export function useProductPages(
  scope: string,
  query: string,
  filters: Record<string, string | boolean | number>,
) {
  const [term, setTerm] = useState(query);
  useEffect(() => {
    const timer = setTimeout(() => setTerm(query), query ? 180 : 0);
    return () => clearTimeout(timer);
  }, [query]);

  const waiting = query !== term;
  const params = { ...filters, q: term, limit: pageSize };
  const result = useInfiniteQuery({
    queryKey: ["product-pages", scope, params],
    enabled: !waiting,
    initialPageParam: 1,
    queryFn: async ({ signal, pageParam }) => {
      const response = await api.products.list(
        { ...params, page: pageParam },
        signal,
      );
      return {
        items: response.data.map(mapApiProduct),
        hasMore: response.hasMore ?? response.data.length === pageSize,
      };
    },
    getNextPageParam: (last, pages) =>
      last.hasMore ? pages.length + 1 : undefined,
    staleTime: 30_000,
    retry: false,
  });

  const items = useMemo(() => {
    const products = new Map<string, Product>();
    for (const page of result.data?.pages ?? []) {
      for (const product of page.items) {
        if (!products.has(product.id)) products.set(product.id, product);
      }
    }
    return [...products.values()];
  }, [result.data]);

  return {
    items: waiting ? [] : items,
    loading: waiting || result.isPending,
    fetchingMore: result.isFetchingNextPage,
    error: !waiting && result.isError && !result.data,
    more: !waiting && result.hasNextPage,
    loadMore: () => {
      if (!waiting && result.hasNextPage && !result.isFetching) {
        void result.fetchNextPage({ cancelRefetch: false });
      }
    },
    retry: () => {
      void result.refetch();
    },
  };
}
