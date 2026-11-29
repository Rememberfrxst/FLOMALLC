import { ProductGridSkeleton } from "@/components/SkeletonLoader";
import React, { useState, useCallback, useEffect } from "react";
import {
  View,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  useWindowDimensions,
} from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/Text";
import { Icon } from "@/components/StoreIcon";
import { StoreHeader, DepartmentTabs } from "@/components/StoreHeader";
import CategoryThumbnail from "@/components/CategoryThumbnail";
import { ProductFeed } from "@/components/ProductFeed";
import { useProductPages } from "@/hooks/useProductPages";
import { LoadState } from "@/components/ShopUI";
import { useColors } from "@/hooks/useColors";
import { api, ApiCategory } from "@/services/api";
export default function Categories() {
  const c = useColors(),
    insets = useSafeAreaInsets(),
    { width } = useWindowDimensions(),
    params = useLocalSearchParams<{ q?: string }>();
  const [cats, setCats] = useState<ApiCategory[]>([]),
    [department, setDepartment] = useState(""),
    [section, setSection] = useState("new"),
    [query, setQuery] = useState(params.q || "");
  const roots = cats.filter(
      (cat) =>
        !cat.parentId || !cats.some((parent) => parent.id === cat.parentId),
    ),
    children = department
      ? cats.filter((cat) => cat.parentId === department)
      : roots,
    rail = children.length ? children : roots,
    selected = cats.find((cat) => cat.id === section),
    selectedDepartment = cats.find((cat) => cat.id === department),
    category = selected?.id || department,
    railWidth = Math.min(180, Math.round(width * 0.34)),
    thumbSize = Math.min(72, Math.floor((width - railWidth - 32) / 3)),
    tiles = selected
      ? cats.filter((cat) => cat.parentId === selected.id)
      : children,
    visibleTiles = tiles.length ? tiles : rail;
  useFocusEffect(
    useCallback(() => {
      let active = true;
      api.categories
        .list()
        .then((result) => {
          if (active) setCats(result);
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }, []),
  );
  useEffect(() => {
    if (typeof params.q === "string") setQuery(params.q);
  }, [params.q]);
  const { items, loading, fetchingMore, error, more, retry, loadMore } =
    useProductPages("category-tab", query.trim(), {
      category,
      sort: section === "new" ? "newest" : "popular",
    });
  const browse = (slug: string, title: string) =>
    router.push({ pathname: "/products", params: { category: slug, title } });
  return (
    <View
      testID="category-screen"
      style={{ flex: 1, backgroundColor: c.background, paddingTop: insets.top }}
    >
      <StoreHeader query={query} onChangeQuery={setQuery} onSearch={setQuery} />
      <View style={{ borderBottomWidth: 1, borderColor: c.border }}>
        <DepartmentTabs
          tabs={[
            { id: "", name: "All" },
            ...roots.map((cat) => ({ id: cat.id, name: cat.name })),
          ]}
          active={department}
          onChange={(id) => {
            setDepartment(id);
            setSection("new");
          }}
        />
      </View>
      <View style={{ flex: 1, flexDirection: "row" }}>
        <ScrollView
          style={{
            width: railWidth,
            maxWidth: railWidth,
            backgroundColor: c.muted,
          }}
          contentContainerStyle={{ paddingBottom: 20 }}
          showsVerticalScrollIndicator={false}
        >
          {[
            { id: "new", name: "New In" },
            { id: "best", name: "Best Sellers" },
            ...rail,
          ].map((item) => (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityState={{ selected: section === item.id }}
              key={item.id}
              onPress={() => setSection(item.id)}
              style={[
                s.nav,
                {
                  backgroundColor: section === item.id ? c.card : c.muted,
                  borderLeftColor:
                    section === item.id ? c.foreground : "transparent",
                },
              ]}
            >
              <Text
                style={{
                  fontSize: 13,
                  color: section === item.id ? c.foreground : c.mutedForeground,
                  fontFamily:
                    section === item.id
                      ? "GoogleSans_700Bold"
                      : "GoogleSans_400Regular",
                  lineHeight: 20,
                }}
              >
                {item.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <ProductFeed
          key={JSON.stringify([query.trim(), category, section])}
          products={items}
          compact
          style={s.feed}
          contentContainerStyle={s.feedContent}
          rowStyle={s.feedRow}
          header={
            <>
              <Text style={[s.heading, { color: c.foreground }]}>
                {query
                  ? `Results for “${query}”`
                  : selected?.name ||
                    `${section === "new" ? "New In" : "Best Sellers"}${selectedDepartment ? " " + selectedDepartment.name : ""}`}
              </Text>
              {!query && (
                <View style={s.tiles}>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="View all products in this category"
                    onPress={() =>
                      browse(
                        selected?.slug || selectedDepartment?.slug || "",
                        selected?.name ||
                          selectedDepartment?.name ||
                          "All products",
                      )
                    }
                    style={s.tile}
                  >
                    <View
                      style={{
                        height: thumbSize,
                        width: thumbSize,
                        borderRadius: thumbSize * 0.3,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: c.secondary,
                      }}
                    >
                      <Icon name="grid-outline" size={28} />
                    </View>
                    <Text style={[s.tileLabel, { color: c.mutedForeground }]}>
                      View all
                    </Text>
                  </TouchableOpacity>
                  {visibleTiles.map((cat) => (
                    <TouchableOpacity
                      key={cat.id}
                      onPress={() => browse(cat.slug, cat.name)}
                      style={s.tile}
                    >
                      <CategoryThumbnail category={cat} size={thumbSize} />
                      <Text
                        numberOfLines={2}
                        style={[s.tileLabel, { color: c.mutedForeground }]}
                      >
                        {cat.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
              <Text
                style={[
                  s.heading,
                  { color: c.foreground, marginTop: 8, marginBottom: 12 },
                ]}
              >
                {query ? "Products" : "Recommended"}
              </Text>
            </>
          }
          footer={
            <>
              {loading ? (
                <ProductGridSkeleton />
              ) : error ? (
                <LoadState error="load" retry={retry} />
              ) : !items.length ? (
                <LoadState empty="No products found" />
              ) : null}
              {more && (
                <TouchableOpacity
                  disabled={fetchingMore}
                  onPress={loadMore}
                  style={s.more}
                >
                  <Text style={{ fontSize: 12, color: c.foreground }}>
                    {fetchingMore ? "Loading…" : "View more"}
                  </Text>
                </TouchableOpacity>
              )}
            </>
          }
        />
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  feed: { flex: 1 },
  feedContent: { paddingHorizontal: 10, paddingBottom: 20 },
  feedRow: { paddingBottom: 8 },
  more: { padding: 16, alignItems: "center" },
  nav: {
    paddingHorizontal: 12,
    paddingVertical: 17,
    borderLeftWidth: 4,
    minHeight: 53,
  },
  heading: {
    fontSize: 14,
    fontFamily: "GoogleSans_600SemiBold",
    paddingTop: 16,
    marginBottom: 12,
    lineHeight: 20,
  },
  tiles: {
    flexDirection: "row",
    flexWrap: "wrap",
    rowGap: 12,
    marginBottom: 13,
  },
  tile: { width: "33.333%", alignItems: "center", paddingHorizontal: 2 },
  tileLabel: {
    fontSize: 10,
    textAlign: "center",
    lineHeight: 14,
    marginTop: 6,
    minHeight: 28,
  },
});
