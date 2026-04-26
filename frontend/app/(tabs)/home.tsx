import { useRouter } from "expo-router";
import React from "react";
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

export default function HomeTabScreen() {
  const router = useRouter();

  const handleNavigation = (route: string) => {
    router.push(route);
  };

  return (
    <ScrollView contentContainerStyle={styles.scrollContent}>
      <View style={styles.container}>
        <Text style={styles.welcomeTitle}>欢迎使用</Text>
        <Text style={styles.appTitle}>老年辅助应用</Text>

        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={styles.featureButton}
            onPress={() => handleNavigation("/(tabs)/reader")}
            activeOpacity={0.8}
          >
            <View style={styles.featureButtonContent}>
              <Text style={styles.featureButtonIcon}>📖</Text>
              <Text style={styles.featureButtonText}>阅读器</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.featureButton}
            onPress={() => handleNavigation("/(tabs)/health")}
            activeOpacity={0.8}
          >
            <View style={styles.featureButtonContent}>
              <Text style={styles.featureButtonIcon}>💊</Text>
              <Text style={styles.featureButtonText}>健康</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.featureButton}
            onPress={() => handleNavigation("/(tabs)/contacts")}
            activeOpacity={0.8}
          >
            <View style={styles.featureButtonContent}>
              <Text style={styles.featureButtonIcon}>📞</Text>
              <Text style={styles.featureButtonText}>联系家人</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.featureButton}
            onPress={() => handleNavigation("/(tabs)/help")}
            activeOpacity={0.8}
          >
            <View style={styles.featureButtonContent}>
              <Text style={styles.featureButtonIcon}>✈️</Text>
              <Text style={styles.featureButtonText}>远程协助</Text>
            </View>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    flexGrow: 1,
    paddingTop: 0,
    paddingBottom: 0,
  },
  container: {
    paddingTop: 20,
    paddingHorizontal: 20,
    paddingBottom: 20,
    backgroundColor: "#f8f9fa",
    minHeight: "100%",
  },
  welcomeTitle: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#2c3e50",
    textAlign: "center",
    marginBottom: 8,
  },
  appTitle: {
    fontSize: 20,
    color: "#666",
    textAlign: "center",
    marginBottom: 30,
  },
  buttonContainer: {
    gap: 15,
  },
  featureButton: {
    backgroundColor: "white",
    padding: 20,
    borderRadius: 15,
    borderWidth: Platform.OS === "ios" ? 0 : 2,
    borderColor: "#e1e8ed",
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  featureButtonContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  featureButtonIcon: {
    fontSize: 32,
    marginRight: 15,
  },
  featureButtonText: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#2c3e50",
  },
});
