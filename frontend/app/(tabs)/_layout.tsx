import { Tabs } from "expo-router";
import React from "react";
import { Platform } from "react-native";

import { HapticTab } from "@/components/HapticTab";
import { IconSymbol } from "@/components/ui/IconSymbol";
import TabBarBackground from "@/components/ui/TabBarBackground";
import { Colors } from "@/constants/Colors";
import { useColorScheme } from "@/hooks/useColorScheme";

export default function TabLayout() {
  const colorScheme = useColorScheme();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Colors[colorScheme ?? "light"].tint,
        headerShown: true,
        headerStyle: {
          backgroundColor: "#f8f9fa",
          elevation: 0,
          shadowOpacity: 0,
          borderBottomWidth: 1,
          borderBottomColor: "#e1e8ed",
        },
        headerTitleStyle: {
          fontSize: 24,
          fontWeight: "bold",
        },
        tabBarButton: HapticTab,
        tabBarBackground: TabBarBackground,
        tabBarStyle: Platform.select({
          ios: {
            // Use a solid background on iOS
            backgroundColor: "#f8f9fa",
          },
          default: {},
        }),
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: "首页",
          tabBarIcon: ({ color }) => (
            <IconSymbol size={28} name="house.fill" color={color} />
          ),
          headerLeft: () => null,
          headerTitleAlign: "center",
        }}
      />
      <Tabs.Screen
        name="my"
        options={{
          title: "我的",
          tabBarIcon: ({ color }) => (
            <IconSymbol size={28} name="person.fill" color={color} />
          ),
          headerLeft: () => null,
          headerTitleAlign: "center",
        }}
      />
      <Tabs.Screen
        name="reader"
        options={{
          href: null,
          headerShown: true,
          title: "阅读器",
          headerTitleAlign: "center",
        }}
      />
      <Tabs.Screen
        name="health"
        options={{
          href: null,
          headerShown: true,
          title: "健康",
          headerTitleAlign: "center",
        }}
      />
      <Tabs.Screen
        name="contacts"
        options={{
          href: null,
          headerShown: true,
          title: "联系家人",
          headerTitleAlign: "center",
        }}
      />
      <Tabs.Screen
        name="help"
        options={{
          href: null,
          headerShown: true,
          title: "远程协助",
          headerTitleAlign: "center",
        }}
      />
    </Tabs>
  );
}
