import React, { useState } from "react";
import {
  View,
  TouchableOpacity,
  StyleSheet,
  Share,
  ScrollView,
} from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { TextInput } from "./TextInput";
import { Text } from "./Text";
import { Icon } from "./StoreIcon";
import { useColors } from "@/hooks/useColors";
import { useCart } from "@/context/CartContext";
import { useDesktopWeb } from "@/hooks/useDesktopWeb";
import { DesktopStoreHeader } from "./DesktopStoreHeader";

export const STORE_HEADER_HEIGHT = 56;
export const COMPACT_TABS_HEIGHT = 39;

const LOGO_TRANSPARENT = require("@/assets/images/logo-transparent.png");

export function StoreHeader({
  query,
  onChangeQuery,
  onSearch,
  back = false,
  inverse = false,
  headerSolid = false,
  largerSearchButton = false,
  productName,
  onMore,
}: {
  query?: string;
  onChangeQuery?: (q: string) => void;
  onSearch?: (q: string) => void;
  back?: boolean;
  inverse?: boolean;
  headerSolid?: boolean;
  largerSearchButton?: boolean;
  productName?: string;
  onMore?: () => void;
}) {
  const c = useColors(),
    cart = useCart(),
    desktop = useDesktopWeb(),
    [local, setLocal] = useState(""),
    value = query ?? local,
    setText = onChangeQuery || setLocal,
    fg = inverse ? "#FFFFFF" : headerSolid ? "#0F172A" : c.foreground;

  const search = () => {
    const term = value.trim();
    if (onSearch) onSearch(term);
    else router.push({ pathname: "/products", params: { q: term } });
  };

  // The native/mobile header stays intact. Only a wide browser gets the
  // marketplace navigation, so changing web UX cannot alter the app layout.
  if (desktop) {
    return (
      <DesktopStoreHeader
        query={query}
        onChangeQuery={onChangeQuery}
        onSearch={onSearch}
        back={back}
        productName={productName}
      />
    );
  }

  const iconBtnStyle = inverse ? s.inverseActionBtn : s.plainActionBtn;

  return (
    <View style={s.header}>
      {back ? (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={8}
          style={iconBtnStyle}
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/")
          }
        >
          <Icon name="chevron-back" color={fg} size={22} />
        </TouchableOpacity>
      ) : (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="FLOMA Home"
          hitSlop={6}
          onPress={() => router.replace("/")}
          style={s.logoBtn}
        >
          <Image
            source={LOGO_TRANSPARENT}
            style={s.brandLogo}
            contentFit="contain"
          />
        </TouchableOpacity>
      )}

      <View
        style={[
          s.search,
          largerSearchButton && s.largerSearch,
          {
            backgroundColor: "#FFFFFF",
            borderColor: inverse
              ? "rgba(255,255,255,0.55)"
              : headerSolid
                ? "#C4D6F2"
                : c.border,
          },
          inverse ? s.searchShadowInverse : s.searchShadow,
        ]}
      >
        <TextInput
          accessibilityLabel="Search products"
          placeholder="Search Floma"
          placeholderTextColor="#64748B"
          value={value}
          onChangeText={setText}
          onSubmitEditing={search}
          returnKeyType="search"
          style={[s.input, { color: "#0F172A" }]}
        />
        {value.length > 0 && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            hitSlop={6}
            onPress={() => setText("")}
            style={s.clearBtn}
          >
            <Icon name="close-circle" size={16} color="#94A3B8" />
          </TouchableOpacity>
        )}
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Submit search"
          hitSlop={6}
          onPress={search}
          style={[s.submit, largerSearchButton && s.largerSubmit]}
        >
          <Icon name="search-outline" size={16} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {!back && (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Notifications"
          hitSlop={6}
          style={iconBtnStyle}
          onPress={() => router.push("/notifications")}
        >
          <Icon name="notifications-outline" color={fg} size={22} />
        </TouchableOpacity>
      )}

      {back && (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`Cart, ${cart.itemCount} items`}
          hitSlop={6}
          onPress={() => router.push("/(tabs)/cart")}
          style={[iconBtnStyle, { position: "relative" }]}
        >
          <Icon name="cart-outline" color={fg} size={22} />
          {cart.itemCount > 0 && (
            <View style={[s.badge, { backgroundColor: c.accent }]}>
              <Text
                style={{
                  fontSize: 9,
                  color: "#fff",
                  fontFamily: "GoogleSans_700Bold",
                }}
              >
                {cart.itemCount}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      )}

      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={productName ? "Share product" : "Wishlist"}
        hitSlop={6}
        style={iconBtnStyle}
        onPress={() =>
          productName
            ? void Share.share({ message: productName })
            : router.push("/wishlist")
        }
      >
        <Icon
          name={productName ? "share-outline" : "heart-outline"}
          color={fg}
          size={22}
        />
      </TouchableOpacity>

      {back && onMore && (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="More product options"
          onPress={onMore}
          style={iconBtnStyle}
          hitSlop={6}
        >
          <Icon name="ellipsis-horizontal" color={fg} size={21} />
        </TouchableOpacity>
      )}
    </View>
  );
}

export function DepartmentTabs({
  tabs,
  active,
  onChange,
  inverse = false,
  compact = false,
}: {
  tabs: { id: string; name: string }[];
  active: string;
  onChange: (id: string) => void;
  inverse?: boolean;
  compact?: boolean;
}) {
  const c = useColors();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[s.tabs, compact && { flexGrow: 1, justifyContent: "space-between", gap: 14, height: COMPACT_TABS_HEIGHT }]}
    >
      {tabs.map((tab) => (
        <TouchableOpacity
          key={tab.id}
          accessibilityRole="tab"
          accessibilityState={{ selected: tab.id === active }}
          aria-selected={tab.id === active}
          onPress={() => onChange(tab.id)}
          style={[
            s.tab,
            {
              borderBottomColor:
                tab.id === active
                  ? inverse
                    ? "#fff"
                    : c.foreground
                  : "transparent",
            },
          ]}
        >
          <Text
            style={{
              color: inverse
                ? "#fff"
                : tab.id === active
                  ? c.foreground
                  : c.mutedForeground,
              fontSize: 14,
              fontFamily:
                tab.id === active
                  ? "GoogleSans_700Bold"
                  : "GoogleSans_400Regular",
            }}
          >
            {tab.name}
          </Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  header: {
    height: STORE_HEADER_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    gap: 8,
  },
  logoBtn: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
    flexShrink: 0,
  },
  brandLogo: {
    width: 28,
    height: 28,
    backgroundColor: "transparent",
  },
  plainActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  inverseActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(15, 23, 42, 0.28)",
    alignItems: "center",
    justifyContent: "center",
  },
  search: {
    flex: 1,
    minWidth: 0,
    height: 32,
    borderWidth: 1,
    borderRadius: 20,
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
  },
  searchShadow: {
    shadowColor: "#0F172A",
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  largerSearch: { height: 34 },
  searchShadowInverse: {
    shadowColor: "#000000",
    shadowOpacity: 0.14,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  input: {
    flex: 1,
    minWidth: 0,
    flexBasis: 0,
    paddingLeft: 16,
    paddingRight: 4,
    fontSize: 13.5,
    fontFamily: "GoogleSans_400Regular",
    height: 30,
    paddingVertical: 0,
    outlineWidth: 0,
  } as any,
  clearBtn: {
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  submit: {
    width: 42,
    height: 26,
    borderRadius: 13,
    backgroundColor: "#111111",
    flexShrink: 0,
    marginRight: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  largerSubmit: { width: 48, height: 30, borderRadius: 15 },
  tabs: { gap: 22, paddingHorizontal: 14, height: 42, alignItems: "center" },
  tab: { height: 37, paddingTop: 7, borderBottomWidth: 3 },
  badge: {
    position: "absolute",
    right: -1,
    top: -1,
    borderRadius: 8,
    minWidth: 15,
    height: 15,
    paddingHorizontal: 3,
    alignItems: "center",
    justifyContent: "center",
  },
});
