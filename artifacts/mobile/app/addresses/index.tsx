import React, { useRef, useState } from "react";
import {
  View,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Linking,
  Platform,
  ActivityIndicator,
} from "react-native";
import * as Location from "expo-location";
import { router } from "expo-router";
import { Text } from "@/components/Text";
import { TextInput } from "@/components/TextInput";
import { Icon } from "@/components/StoreIcon";
import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";
export default function Addresses() {
  const c = useColors(),
    { user, addAddress, setDefaultAddress } = useAuth();
  const [show, setShow] = useState(false),
    [busy, setBusy] = useState(false),
    [locating, setLocating] = useState(false),
    [locationNotice, setLocationNotice] = useState(""),
    [needsSettings, setNeedsSettings] = useState(false),
    [error, setError] = useState(""),
    [draft, setDraft] = useState({
      line1: "",
      line2: "",
      city: "",
      state: "",
      pincode: "",
    });
  const locationInFlight = useRef(false);
  const fetchCurrentAddress = async () => {
    if (locationInFlight.current || busy) return;
    setShow(true);
    setError("");
    setLocationNotice("");
    setNeedsSettings(false);
    if (Platform.OS === "web") {
      setError(
        "Current address lookup is available in the Android and iOS apps. You can enter an address here.",
      );
      return;
    }
    locationInFlight.current = true;
    setLocating(true);
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      if (!(await Location.hasServicesEnabledAsync())) {
        setError("Turn on Location Services on your phone, then try again.");
        return;
      }
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setNeedsSettings(!permission.canAskAgain);
        setError(
          "Allow location access to fetch your address, or enter it manually.",
        );
        return;
      }
      const address = await Promise.race([
        (async () => {
          const { coords } = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.High,
          });
          const [result] = await Location.reverseGeocodeAsync({
            latitude: coords.latitude,
            longitude: coords.longitude,
          });
          return result;
        })(),
        new Promise<never>((_, reject) => {
          timeout = setTimeout(
            () => reject(new Error("Location lookup timed out")),
            15_000,
          );
        }),
      ]);
      if (!address) {
        setError(
          "We couldn't find a postal address for this location. Enter it manually or try again.",
        );
        return;
      }
      const street = [address.streetNumber, address.street]
        .filter(Boolean)
        .join(" ");
      const area = address.district || address.subregion || "";
      const pin = address.postalCode?.replace(/\s/g, "") ?? "";
      setDraft((previous) => ({
        line1: street || address.name || previous.line1,
        line2: previous.line2 || (area !== address.city ? area : ""),
        city:
          address.city ||
          address.subregion ||
          address.district ||
          previous.city,
        state: address.region || previous.state,
        pincode: /^\d{6}$/.test(pin) ? pin : previous.pincode,
      }));
      setLocationNotice(
        "Review the address and add your flat or house number if needed.",
      );
    } catch {
      setError(
        "Could not fetch your current address. Try again or enter it manually.",
      );
    } finally {
      clearTimeout(timeout);
      locationInFlight.current = false;
      setLocating(false);
    }
  };
  const save = async () => {
    if (
      !draft.line1.trim() ||
      !draft.city.trim() ||
      !draft.state.trim() ||
      !/^\d{6}$/.test(draft.pincode)
    ) {
      setError("Add your street, city, state and a valid 6-digit PIN code.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await addAddress({
        ...draft,
        name: user!.name,
        phone: user!.phone,
        isDefault: !user!.addresses.length,
      });
      setShow(false);
      setLocationNotice("");
      setDraft({ line1: "", line2: "", city: "", state: "", pincode: "" });
    } catch (e: any) {
      setError(e.message || "Could not save address. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  if (!user)
    return (
      <View style={[s.empty, { backgroundColor: c.background }]}>
        <Icon name="location-outline" color={c.primary} size={35} />
        <Text style={{ color: c.foreground, marginVertical: 20 }}>
          Sign in to save your delivery addresses.
        </Text>
        <TouchableOpacity
          onPress={() => router.push("/auth/login")}
          style={[s.button, { backgroundColor: c.primary }]}
        >
          <Text style={{ color: "#fff" }}>Sign in</Text>
        </TouchableOpacity>
      </View>
    );
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.background }}
      contentContainerStyle={{ padding: 22, paddingBottom: 50 }}
    >
      <Text
        style={{
          fontSize: 28,
          color: c.foreground,
          fontFamily: "GoogleSans_600SemiBold",
        }}
      >
        A place for your good finds.
      </Text>
      <Text
        style={{
          fontSize: 13,
          color: c.mutedForeground,
          marginTop: 8,
          marginBottom: 24,
        }}
      >
        Choose where we should deliver.
      </Text>
      {user.addresses.map((a) => (
        <View
          key={a.id}
          style={[
            s.card,
            {
              backgroundColor: c.card,
              borderColor: a.isDefault ? c.primary : c.border,
            },
          ]}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Icon name="home-outline" color={c.primary} />
            <Text
              style={{
                color: c.foreground,
                fontSize: 15,
                fontFamily: "GoogleSans_600SemiBold",
              }}
            >
              {a.name || user.name}
            </Text>
            {a.isDefault && (
              <Text style={{ fontSize: 10, color: c.primary }}>DEFAULT</Text>
            )}
          </View>
          <Text
            style={{
              color: c.mutedForeground,
              fontSize: 13,
              lineHeight: 23,
              marginVertical: 12,
            }}
          >
            {[a.line1, a.line2, `${a.city}, ${a.state} ${a.pincode}`]
              .filter(Boolean)
              .join("\n")}
          </Text>
          {!a.isDefault && (
            <TouchableOpacity
              onPress={async () => {
                try {
                  await setDefaultAddress(a.id);
                } catch {
                  setError("Could not update default address");
                }
              }}
            >
              <Text style={{ color: c.primary, fontSize: 12 }}>
                Use as default
              </Text>
            </TouchableOpacity>
          )}
        </View>
      ))}
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={
          locating ? "Finding your address" : "Fetch Current Address"
        }
        accessibilityState={{ disabled: locating || busy, busy: locating }}
        disabled={locating || busy}
        onPress={fetchCurrentAddress}
        style={[
          s.button,
          s.locationButton,
          { borderColor: c.border, backgroundColor: c.card },
        ]}
      >
        {locating ? (
          <ActivityIndicator size="small" color={c.primary} />
        ) : (
          <Icon name="locate-outline" color={c.primary} size={18} />
        )}
        <Text
          style={{ color: c.primary, fontFamily: "GoogleSans_600SemiBold" }}
        >
          {locating ? "Finding your address…" : "Fetch Current Address"}
        </Text>
      </TouchableOpacity>
      {error ? (
        <Text
          accessibilityRole="alert"
          style={{ color: c.destructive, marginBottom: 12 }}
        >
          {error}
        </Text>
      ) : null}
      {needsSettings && (
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => void Linking.openSettings()}
          style={s.button}
        >
          <Text style={{ color: c.primary }}>Open location settings</Text>
        </TouchableOpacity>
      )}
      {!!locationNotice && (
        <Text
          accessibilityLiveRegion="polite"
          style={{ color: c.mutedForeground, marginBottom: 12 }}
        >
          {locationNotice}
        </Text>
      )}
      {show ? (
        <View
          style={[s.card, { backgroundColor: c.card, borderColor: c.border }]}
        >
          {[
            { key: "line1", label: "Street address" },
            { key: "line2", label: "Apartment, area (optional)" },
            { key: "city", label: "City" },
            { key: "state", label: "State" },
            { key: "pincode", label: "PIN code" },
          ].map((f) => (
            <View key={f.key} style={{ marginBottom: 15 }}>
              <Text
                style={{ color: c.foreground, fontSize: 12, marginBottom: 7 }}
              >
                {f.label}
              </Text>
              <TextInput
                editable={!locating && !busy}
                accessibilityLabel={f.label}
                value={draft[f.key as keyof typeof draft]}
                onChangeText={(v) =>
                  setDraft((previous) => ({ ...previous, [f.key]: v }))
                }
                keyboardType={f.key === "pincode" ? "number-pad" : "default"}
                style={[
                  s.input,
                  { borderColor: c.border, color: c.foreground },
                ]}
              />
            </View>
          ))}
          <TouchableOpacity
            disabled={busy || locating}
            onPress={save}
            style={[s.button, { backgroundColor: c.primary }]}
          >
            <Text style={{ color: "#fff" }}>
              {busy ? "Saving…" : "Save delivery address"}
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Add an address"
          onPress={() => setShow(true)}
          style={[
            s.button,
            { backgroundColor: c.primary, flexDirection: "row", gap: 12 },
          ]}
        >
          <Icon name="add" color="#fff" size={18} />
          <Text style={{ color: "#fff" }}>Add an address</Text>
        </TouchableOpacity>
      )}
    </ScrollView>
  );
}
const s = StyleSheet.create({
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 25,
  },
  card: { padding: 20, borderWidth: 1, borderRadius: 14, marginBottom: 18 },
  input: { height: 44, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12 },
  locationButton: {
    flexDirection: "row",
    gap: 10,
    borderWidth: 1,
    marginBottom: 12,
  },
  button: {
    padding: 15,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
});
