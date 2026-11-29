import React, { memo, useState } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { formatPrice } from "@/constants/data";
import { mapApiProduct, type ApiProduct } from "@/services/api";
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

function CollectionOffer({ product }: { product: ApiProduct }) {
  const { image, thumbnail, discount, price } = mapApiProduct(product);
  const photo = thumbnail || image;
  const [failedPhoto, setFailedPhoto] = useState<string>();
  const source = (photo !== failedPhoto && photo) || demoArtwork[product.slug];
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={`${product.name}, ${discount > 0 ? `${discount}% off, ` : ""}${formatPrice(price)}`}
      onPress={() => router.push(`/product/${product.id}`)}
      style={s.offer}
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
        <Text adjustsFontSizeToFit numberOfLines={1} style={s.offerText}>
          {discount > 0 ? `${discount}% OFF` : formatPrice(price)}
        </Text>
      </View>
      <View style={s.caption}>
        <Text numberOfLines={1} style={s.name}>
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

export const HomeCollection = memo(function HomeCollection({
  title,
  products,
  background,
  size,
  onShopAll,
}: {
  title: string;
  products: ApiProduct[];
  background: number;
  size: number;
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
      style={[s.panel, { width: size, height: size }]}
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
      <View style={s.grid}>
        {rows.map((row) => (
          <View key={row[0].id} style={s.row}>
            {row.map((product) => (
              <CollectionOffer key={product.id} product={product} />
            ))}
          </View>
        ))}
      </View>
    </View>
  );
});

const s = StyleSheet.create({
  panel: {
    marginBottom: 12,
    padding: 12,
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
