import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useColors } from "@/hooks/useColors";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useTheme } from "@/context/ThemeContext";

export function Shimmer({ children }: React.PropsWithChildren) {
  const progress = useRef(new Animated.Value(0)).current;
  const [width, setWidth] = useState(0);
  const reduced = useReducedMotion();
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  const beam = width * 0.61;
  useEffect(() => {
    if (reduced || !width) return;
    progress.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(progress, {
          toValue: 1,
          duration: 1100,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
          isInteraction: false,
        }),
        Animated.delay(170),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [progress, reduced, width]);
  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ overflow: "hidden" }}
    >
      {children}
      {!reduced && width > 0 && (
        <Animated.View
          testID="skeleton-shimmer"
          pointerEvents="none"
          aria-hidden
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            width: beam,
            transform: [
              {
                translateX: progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-beam, width],
                }),
              },
            ],
          }}
        >
          <LinearGradient
            colors={[
              "rgba(255,255,255,0)",
              dark ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.25)",
              dark ? "rgba(255,255,255,0.17)" : "rgba(255,255,255,0.86)",
              dark ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.25)",
              "rgba(255,255,255,0)",
            ]}
            locations={[0, 0.25, 0.48, 0.68, 1]}
            start={{ x: 0, y: 0.4 }}
            end={{ x: 1, y: 0.56 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      )}
    </View>
  );
}

export function ProductGridSkeleton({ rows = 2 }: { rows?: number }) {
  const c = useColors();
  const fill = { backgroundColor: c.border, borderRadius: 6 };
  return (
    <View
      testID="product-grid-skeleton"
      accessible
      accessibilityLabel="Loading products"
      aria-busy
    >
      <Shimmer>
        <View style={{ padding: 6, gap: 16 }}>
          {Array.from({ length: rows }, (_, row) => (
            <View key={row} style={{ flexDirection: "row", gap: 10 }}>
              {[0, 1].map((col) => (
                <View key={col} style={{ flex: 1, gap: 8 }}>
                  <View
                    style={[fill, { aspectRatio: 0.76, borderRadius: 8 }]}
                  />
                  <View style={[fill, { height: 12, width: "83%" }]} />
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <View style={[fill, { height: 15, width: "42%" }]} />
                    <View
                      style={[
                        fill,
                        { height: 25, width: 38, borderRadius: 13 },
                      ]}
                    />
                  </View>
                </View>
              ))}
            </View>
          ))}
        </View>
      </Shimmer>
    </View>
  );
}
