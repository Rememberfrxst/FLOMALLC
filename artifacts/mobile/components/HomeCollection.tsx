import React, { memo, useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { formatPrice } from "@/constants/data";
import { mapApiProduct, type ApiProduct } from "@/services/api";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { Icon } from "./StoreIcon";
import { Text } from "./Text";

const demoArtwork: Record<string, number> = {
  "demo-shearling-fleece-pullover": require("../assets/collections/offers/fleece.webp"),
  "demo-festive-glow-illuminator": require("../assets/collections/offers/illuminator.webp"),
  "demo-diwali-candle-duo": require("../assets/collections/offers/candles.webp"),
  "demo-diwali-lantern-set": require("../assets/collections/offers/lantern.webp"),
  "demo-essential-oversized-tshirt": require("../assets/collections/offers/tee.webp"),
  "demo-washed-denim-jacket": require("../assets/collections/offers/denim.webp"),
  "demo-relaxed-utility-cargo": require("../assets/collections/offers/cargo.webp"),
  "demo-premium-knit-polo": require("../assets/collections/offers/polo.webp"),
};

const panelPadding = 12;
const portraitGap = 8;

function CollectionOffer({
  product,
  portraitWidth,
}: {
  product: ApiProduct;
  portraitWidth?: number;
}) {
  const { image, thumbnail, discount, price } = mapApiProduct(product);
  const photo = thumbnail || image;
  const [failedPhoto, setFailedPhoto] = useState<string>();
  const source = (photo !== failedPhoto && photo) || demoArtwork[product.slug];
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={`${product.name}, ${discount > 0 ? `${discount}% off, ` : ""}${formatPrice(price)}`}
      onPress={() => router.push(`/product/${product.id}`)}
      style={[
        s.offer,
        portraitWidth !== undefined && [s.portrait, { width: portraitWidth }],
      ]}
    >
      <View style={s.photo}>
        {source ? (
          <Image
            source={source}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            cachePolicy="memory-disk"
            recyclingKey={String(source)}
            onError={() => setFailedPhoto(photo)}
          />
        ) : (
          <Icon name="image-outline" size={30} color="#ECD39B" />
        )}
        <LinearGradient
          colors={["transparent", "rgba(15,8,12,0.92)"]}
          locations={[0.3, 1]}
          style={StyleSheet.absoluteFill}
        />
        <Text
          adjustsFontSizeToFit
          numberOfLines={1}
          style={[
            s.offerText,
            portraitWidth !== undefined && s.portraitOfferText,
          ]}
        >
          {discount > 0 ? `${discount}% OFF` : formatPrice(price)}
        </Text>
      </View>
      <View
        style={[s.caption, portraitWidth !== undefined && s.portraitCaption]}
      >
        <Text
          numberOfLines={1}
          style={[s.name, portraitWidth !== undefined && s.portraitName]}
        >
          {product.name}
        </Text>
        {discount > 0 && (
          <Text numberOfLines={1} style={s.price}>
            {formatPrice(price)}
          </Text>
        )}
      </View>
    </TouchableOpacity>
  );
}

function PortraitCollectionRail({
  products,
  size,
}: {
  products: ApiProduct[];
  size: number;
}) {
  const scroll = useRef<ScrollView>(null);
  const reduced = useReducedMotion();
  const [page, setPage] = useState(0);
  const width = size - 2 * panelPadding;
  const cardWidth = (width - portraitGap) / 2;
  const pageCount = Math.ceil(products.length / 2);
  const firstProduct = products[0]?.id;
  const currentPage = Math.min(page, pageCount - 1);

  useEffect(() => {
    setPage(0);
    scroll.current?.scrollTo({ x: 0, animated: false });
  }, [firstProduct, pageCount, width]);

  const goTo = (next: number) => {
    scroll.current?.scrollTo({ x: next * width, animated: !reduced });
    setPage(next);
  };

  return (
    <>
      <ScrollView
        ref={scroll}
        testID="new-arrivals-carousel"
        horizontal
        pagingEnabled
        directionalLockEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={32}
        onScroll={({ nativeEvent }) => {
          const index = Math.round(nativeEvent.contentOffset.x / width);
          setPage(Math.max(0, Math.min(pageCount - 1, index)));
        }}
        style={s.rail}
      >
        {Array.from({ length: pageCount }, (_, index) => (
          <View
            key={products[index * 2].id}
            style={[s.portraitPage, { width }]}
          >
            {products.slice(index * 2, index * 2 + 2).map((product) => (
              <CollectionOffer
                key={product.id}
                product={product}
                portraitWidth={cardWidth}
              />
            ))}
          </View>
        ))}
      </ScrollView>
      {pageCount > 1 && (
        <View style={s.controls}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Previous new arrivals"
            disabled={currentPage === 0}
            onPress={() => goTo(currentPage - 1)}
            style={[s.arrow, currentPage === 0 && s.disabled]}
          >
            <Icon name="chevron-back" size={17} color="#FFF8EA" />
          </TouchableOpacity>
          <View style={s.dots} aria-hidden>
            {Array.from({ length: pageCount }, (_, index) => (
              <View
                key={index}
                style={[s.dot, index === currentPage && s.currentDot]}
              />
            ))}
          </View>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Next new arrivals"
            disabled={currentPage === pageCount - 1}
            onPress={() => goTo(currentPage + 1)}
            style={[s.arrow, currentPage === pageCount - 1 && s.disabled]}
          >
            <Icon name="chevron-forward" size={17} color="#FFF8EA" />
          </TouchableOpacity>
        </View>
      )}
    </>
  );
}

export const HomeCollection = memo(function HomeCollection({
  title,
  products,
  background,
  size,
  portraitCarousel = false,
  onShopAll,
}: {
  title: string;
  products: ApiProduct[];
  background: number;
  size: number;
  portraitCarousel?: boolean;
  onShopAll: () => void;
}) {
  if (!products.length) return null;
  const rows = [products.slice(0, 2), products.slice(2, 4)].filter(
    (row) => row.length,
  );
  return (
    <View
      testID={
        title === "New Arrivals" ? "new-arrivals-panel" : "best-sellers-panel"
      }
      style={[s.panel, { width: size }, !portraitCarousel && { height: size }]}
    >
      <Image
        source={background}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
      />
      <LinearGradient
        colors={["rgba(27,5,14,0.8)", "rgba(27,5,14,0.15)"]}
        style={StyleSheet.absoluteFill}
      />
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={`Shop all ${title.toLowerCase()}`}
        onPress={onShopAll}
        style={s.heading}
      >
        <Text accessibilityRole="header" style={s.title}>
          {title}
        </Text>
        <Text style={s.shopAll}>Shop all ›</Text>
      </TouchableOpacity>
      {portraitCarousel ? (
        <PortraitCollectionRail products={products} size={size} />
      ) : (
        <View style={s.grid}>
          {rows.map((row) => (
            <View key={row[0].id} style={s.row}>
              {row.map((product) => (
                <CollectionOffer key={product.id} product={product} />
              ))}
            </View>
          ))}
        </View>
      )}
    </View>
  );
});

const s = StyleSheet.create({
  panel: {
    marginBottom: 12,
    padding: panelPadding,
    gap: 9,
    overflow: "hidden",
    backgroundColor: "#481022",
  },
  heading: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  title: { color: "#FFF8EA", fontFamily: "GoogleSans_700Bold", fontSize: 23 },
  shopAll: { color: "#FFDF99", fontFamily: "GoogleSans_700Bold", fontSize: 12 },
  grid: { flex: 1, gap: 7 },
  row: { flex: 1, flexDirection: "row", gap: 7 },
  rail: { flexGrow: 0 },
  portraitPage: { flexDirection: "row", gap: portraitGap },
  portrait: {
    flexBasis: "auto",
    flexGrow: 0,
    flexShrink: 0,
    maxWidth: undefined,
    aspectRatio: 9 / 16,
    borderRadius: 12,
  },
  portraitOfferText: { left: 9, right: 9, bottom: 6, fontSize: 24 },
  portraitCaption: { paddingHorizontal: 9, paddingVertical: 6 },
  portraitName: { fontSize: 12 },
  controls: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 14,
  },
  arrow: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: "#E9BD59",
    alignItems: "center",
    justifyContent: "center",
  },
  disabled: { opacity: 0.32 },
  dots: { flexDirection: "row", alignItems: "center", gap: 5 },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: "#AD746D" },
  currentDot: { width: 14, backgroundColor: "#FFDF99" },
  offer: {
    flexBasis: "48%",
    flexGrow: 1,
    maxWidth: "50%",
    backgroundColor: "#261921",
    borderRadius: 10,
    borderColor: "#E9BD59",
    borderWidth: 1,
    overflow: "hidden",
  },
  photo: { flex: 1, justifyContent: "center", alignItems: "center" },
  offerText: {
    position: "absolute",
    left: 6,
    right: 6,
    bottom: 3,
    color: "#FFF8EC",
    fontFamily: "GoogleSans_700Bold",
    fontSize: 22,
    letterSpacing: -0.55,
  },
  caption: {
    backgroundColor: "#F5D578",
    paddingHorizontal: 6,
    paddingVertical: 4,
    minHeight: 22,
  },
  name: { color: "#271A0F", fontSize: 10, fontFamily: "GoogleSans_700Bold" },
  price: { color: "#271A0F", fontSize: 11, fontFamily: "GoogleSans_700Bold" },
});
