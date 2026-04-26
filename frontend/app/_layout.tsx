import { Stack } from "expo-router";

export default function RootLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen
        name="auth/login"
        options={{
          title: "登录",
        }}
      />
      <Stack.Screen
        name="auth/register"
        options={{
          title: "注册",
        }}
      />
      <Stack.Screen
        name="auth/set-password"
        options={{
          title: "设置密码",
        }}
      />
      <Stack.Screen
        name="(tabs)"
        options={{
          title: "功能页面",
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="+not-found"
        options={{
          title: "页面不存在",
        }}
      />
    </Stack>
  );
}
