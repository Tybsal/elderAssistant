import { Platform } from "react-native";
import Constants from "expo-constants";

const resolveExpoDevHost = (): string => {
  const hostUri =
    Constants.expoConfig?.hostUri ||
    (Constants as any)?.manifest2?.extra?.expoGo?.debuggerHost ||
    (Constants as any)?.manifest?.debuggerHost ||
    "";

  if (!hostUri) return "";
  // hostUri/debuggerHost 常见格式：192.168.1.5:8081
  return hostUri.split(":")[0];
};

const getDefaultHost = (): string => {
  const expoDevHost = resolveExpoDevHost();
  if (expoDevHost) {
    // 真机开发时优先使用局域网IP，避免走127.0.0.1/10.0.2.2导致网络失败
    return expoDevHost;
  }

  // Android emulator cannot reach localhost directly.
  if (Platform.OS === "android") {
    return "10.0.2.2";
  }
  return "127.0.0.1";
};

const trimTrailingSlash = (value: string): string => value.replace(/\/+$/, "");

export const API_BASE_URL =
  trimTrailingSlash(process.env.EXPO_PUBLIC_API_BASE_URL || "") ||
  `http://${getDefaultHost()}:8000`;

export const getApiUrl = (path: string): string => {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
};

export const getJsonHeaders = (
  token?: string | null,
): Record<string, string> => ({
  "Content-Type": "application/json",
  ...(token ? { Authorization: `Bearer ${token}` } : {}),
});
