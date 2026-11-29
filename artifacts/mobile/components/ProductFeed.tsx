import React, { memo, useMemo, type ReactElement } from "react";
import {
  FlatList,
  View,
  type ScrollViewProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { ProductGrid } from "./ShopUI";
import type { Product } from "@/constants/data";

type ProductRow = { key: string; products: Product[] };
type ScrollProps = Pick<
  ScrollViewProps,
  "testID" | "bounces" | "overScrollMode" | "onScroll" | "scrollEventThrottle"
>;

const introRow = { key: "storefront-intro" } as const;
const GridRow = memo(function GridRow({
  first,
  second,
  compact,
  style,
}: {
  first: Product;
  second?: Product;
  compact: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={style}>
      <ProductGrid
        products={second ? [first, second] : [first]}
        compact={compact}
      />
    </View>
  );
});

export function ProductFeed({
  products,
  header,
  intro,
  footer,
  stickyHeader = false,
  compact = false,
  style,
  rowStyle,
  contentContainerStyle,
  scrollProps,
}: {
  products: Product[];
  header?: ReactElement;
  intro?: ReactElement;
  footer?: ReactElement;
  stickyHeader?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
  rowStyle?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  scrollProps?: ScrollProps;
}) {
  const hasIntro = intro !== undefined;
  const rows = useMemo(() => {
    const data: (ProductRow | typeof introRow)[] = hasIntro ? [introRow] : [];
    for (let i = 0; i < products.length; i += 2) {
      data.push({
        key: `product-${products[i].id}`,
        products: products.slice(i, i + 2),
      });
    }
    return data;
  }, [products, hasIntro]);
  return (
    <FlatList
      testID="product-feed"
      {...scrollProps}
      style={style}
      contentContainerStyle={contentContainerStyle}
      data={rows}
      keyExtractor={(row) => row.key}
      ListHeaderComponent={header}
      stickyHeaderIndices={stickyHeader ? [0] : undefined}
      ListFooterComponent={footer}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      initialNumToRender={6}
      maxToRenderPerBatch={6}
      windowSize={5}
      renderItem={({ item }) =>
        "products" in item ? (
          <GridRow
            first={item.products[0]}
            second={item.products[1]}
            compact={compact}
            style={rowStyle}
          />
        ) : (
          (intro ?? null)
        )
      }
    />
  );
}
