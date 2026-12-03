import { Ionicons } from "@expo/vector-icons";
import { router, usePathname, useRootNavigationState } from "expo-router";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCart } from "@/context/CartContext";
import { useTheme } from "@/context/ThemeContext";
import { useColors } from "@/hooks/useColors";
import { Text } from "./Text";

const tabs = [
  {
    name: "index",
    href: "/(tabs)",
    label: "Shop",
    icon: "home",
    outline: "home-outline",
  },
  {
    name: "search",
    href: "/(tabs)/search",
    label: "Category",
    icon: "grid",
    outline: "grid-outline",
  },
  {
    name: "fresh-fits",
    href: "/(tabs)/fresh-fits",
    label: "Fresh Fits",
    icon: "shirt",
    outline: "shirt-outline",
  },
  {
    name: "cart",
    href: "/(tabs)/cart",
    label: "Cart",
    icon: "cart",
    outline: "cart-outline",
  },
  {
    name: "profile",
    href: "/(tabs)/profile",
    label: "Me",
    icon: "person",
    outline: "person-outline",
  },
] as const;

function tabForPath(pathname: string, previousTab?: string) {
  const page = pathname.split("/")[1];
  switch (page) {
    case "search":
    case "category":
      return "search";
    case "fresh-fits":
      return "fresh-fits";
    case "cart":
    case "checkout":
      return "cart";
    case "profile":
    case "account":
    case "addresses":
    case "auth":
    case "order":
    case "orders":
    case "settings":
      return "profile";
    case "product":
    case "products":
    case "offers":
    case "wishlist":
    case "notifications":
      return previousTab ?? "index";
    default:
      return "index";
  }
}

export function MobileBottomBar() {
  const c = useColors();
  const { resolvedTheme } = useTheme();
  const { itemCount } = useCart();
  const { bottom, left, right } = useSafeAreaInsets();
  const pathname = usePathname();
  const navigation = useRootNavigationState();
  const currentRoute = navigation?.routes[navigation.index];
  const tabRoute = navigation?.routes.find((route) => route.name === "(tabs)");
  const tabState = tabRoute?.state;
  const previousTab = tabState?.routes[tabState.index ?? 0]?.name;
  const active = tabForPath(pathname, previousTab);
  const openTab = (href: (typeof tabs)[number]["href"]) => {
    if (currentRoute?.name === "(tabs)") {
      router.navigate(href);
    } else if (tabRoute) {
      router.dismissTo(href);
    } else {
      router.replace(href);
    }
  };

  return (
    <View
      testID="mobile-bottom-bar"
      accessibilityRole="tablist"
      accessibilityLabel="Store navigation"
      style={[
        styles.bar,
        {
          backgroundColor: c.card,
          borderColor: c.border,
          paddingBottom: Platform.OS === "web" ? 7 : Math.max(bottom, 8),
          paddingLeft: left,
          paddingRight: right,
        },
      ]}
    >
      {tabs.map((tab) => {
        const selected = active === tab.name;
        const color = selected
          ? resolvedTheme === "dark"
            ? "#FFFFFF"
            : "#000000"
          : c.mutedForeground;
        return (
          <Pressable
            key={tab.name}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected }}
            aria-selected={selected}
            onPress={() => openTab(tab.href)}
            style={styles.tab}
          >
            <View style={styles.icon}>
              <Ionicons
                name={selected ? tab.icon : tab.outline}
                size={tab.name === "cart" ? 27 : 25}
                color={color}
              />
              {tab.name === "cart" && itemCount > 0 && (
                <View style={[styles.badge, { backgroundColor: c.foreground }]}>
                  <Text style={[styles.badgeText, { color: c.card }]}>
                    {itemCount}
                  </Text>
                </View>
              )}
            </View>
            <Text numberOfLines={1} style={[styles.label, { color }]}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    borderTopWidth: 1,
    paddingTop: 6,
    flexShrink: 0,
  },
  tab: {
    flex: 1,
    minHeight: 55,
    alignItems: "center",
    justifyContent: "center",
  },
  icon: { height: 28, justifyContent: "center" },
  label: { fontFamily: "GoogleSans_500Medium", fontSize: 11, lineHeight: 16 },
  badge: {
    position: "absolute",
    right: -10,
    top: -3,
    borderRadius: 8,
    minWidth: 15,
    height: 15,
    paddingHorizontal: 3,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { fontSize: 8, fontFamily: "GoogleSans_700Bold" },
});
