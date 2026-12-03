import { Tabs } from "expo-router";

export default function TabLayout() {
  return (
    <Tabs tabBar={() => null} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" options={{ title: "Shop" }} />
      <Tabs.Screen name="search" options={{ title: "Category" }} />
      <Tabs.Screen name="fresh-fits" options={{ title: "Fresh Fits" }} />
      <Tabs.Screen name="cart" options={{ title: "Cart" }} />
      <Tabs.Screen name="profile" options={{ title: "Me" }} />
    </Tabs>
  );
}
