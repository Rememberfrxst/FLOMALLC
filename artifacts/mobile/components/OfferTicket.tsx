import React from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import Svg, { Line, Path } from "react-native-svg";
import { Text } from "./Text";

export function OfferTicket({
  title,
  code,
  onPress,
}: {
  title: string;
  code?: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      onPress={onPress}
      accessibilityLabel={
        code ? `${title}, use code ${code}. View offers` : title
      }
      style={s.ticket}
    >
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 390 52"
          preserveAspectRatio="none"
        >
          <Path
            fill="#D9FF38"
            d="M8 3H382Q382 8 388 8V13a3 3 0 0 0 0 6v4a3 3 0 0 0 0 6v4a3 3 0 0 0 0 6v5q-6 0-6 5H8q0-5-6-5v-5a3 3 0 0 0 0-6v-4a3 3 0 0 0 0-6v-4a3 3 0 0 0 0-6V8q6 0 6-5Z"
          />
        </Svg>
      </View>
      <View style={s.tag}>
        <Text style={s.tagText}>OFFER</Text>
      </View>
      <Text style={s.title} numberOfLines={1} adjustsFontSizeToFit>
        {title}
      </Text>
      {code && (
        <View style={s.stub}>
          <Svg width={2} height={36} style={s.perforation}>
            <Line
              x1={1}
              y1={0}
              x2={1}
              y2={36}
              stroke="#253000"
              strokeDasharray="3 2"
            />
          </Svg>
          <Text style={s.label}>Use Code</Text>
          <View style={s.codePill}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={s.code}>
              {code}
            </Text>
          </View>
        </View>
      )}
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  ticket: {
    marginTop: 6,
    minHeight: 52,
    backgroundColor: "#111",
    flexDirection: "row",
    alignItems: "center",
  },
  tag: {
    marginLeft: 12,
    backgroundColor: "#fff",
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderWidth: 1,
    borderColor: "#111",
    borderRadius: 2,
  },
  tagText: { color: "#111", fontSize: 9, fontFamily: "GoogleSans_700Bold" },
  title: {
    flex: 1,
    textAlign: "center",
    fontSize: 29,
    letterSpacing: -1,
    color: "#111",
    fontFamily: "GoogleSans_700Bold",
  },
  stub: {
    maxWidth: "32%",
    minWidth: "24%",
    marginRight: 10,
    paddingLeft: 8,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 40,
  },
  perforation: { position: "absolute", left: 0 },
  label: { color: "#172000", fontSize: 10, fontFamily: "GoogleSans_700Bold" },
  codePill: {
    backgroundColor: "#111",
    borderRadius: 5,
    maxWidth: "100%",
    paddingHorizontal: 8,
  },
  code: { color: "#fff", fontSize: 13, fontFamily: "GoogleSans_700Bold" },
});
