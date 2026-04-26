import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { register } from "@/services/authService";

export default function SetPasswordScreen() {
  const router = useRouter();
  const { phone, code } = useLocalSearchParams<{ phone: string; code: string }>();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [dialogVisible, setDialogVisible] = useState(false);
  const [dialogTitle, setDialogTitle] = useState("提示");
  const [dialogMessage, setDialogMessage] = useState("");

  const showDialog = (title: string, message: string) => {
    setDialogTitle(title);
    setDialogMessage(message);
    setDialogVisible(true);
  };

  const handleSetPassword = async () => {
    if (!password.trim()) {
      showDialog("提示", "请输入密码");
      return;
    }

    if (!/^\d{6}$/.test(password.trim())) {
      showDialog("提示", "密码必须为6位数字");
      return;
    }

    if (password.trim() !== confirmPassword.trim()) {
      showDialog("提示", "两次输入的密码不一致");
      return;
    }

    setIsLoading(true);
    try {
      const response = await register(phone!, code!, password.trim());
      if (response.success) {
        router.replace("/auth/login");
        showDialog("注册成功", "您已成功注册，请使用手机号和密码登录");
      } else {
        const message = response.message || "";
        if (message.includes("验证码错误")) {
          showDialog("注册失败", "验证码输入错误，请重新输入");
          return;
        }
        if (message.includes("已注册") || message.includes("已存在")) {
          showDialog("注册失败", "该账号已存在");
          return;
        }
        showDialog("注册失败", message || "注册失败，请重试");
      }
    } catch {
      showDialog("错误", "注册时出现异常，请稍后再试");
    } finally {
      setIsLoading(false);
    }
  };

  const handleBack = () => {
    router.back();
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={handleBack}>
          <Text style={styles.backButtonText}>返回</Text>
        </TouchableOpacity>
        <Text style={styles.title}>设置密码</Text>
        <View style={styles.placeholder} />
      </View>

      <View style={styles.infoContainer}>
        <Text style={styles.infoText}>手机号：{phone}</Text>
      </View>

      <View style={styles.formContainer}>
        <View style={styles.inputContainer}>
          <Text style={styles.label}>设置密码</Text>
          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            placeholder="请输入6位数字密码"
            placeholderTextColor="#999"
            keyboardType="number-pad"
            maxLength={6}
            secureTextEntry
          />
          <Text style={styles.hint}>密码必须为6位数字</Text>
        </View>

        <View style={styles.inputContainer}>
          <Text style={styles.label}>确认密码</Text>
          <TextInput
            style={styles.input}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            placeholder="请再次输入密码"
            placeholderTextColor="#999"
            keyboardType="number-pad"
            maxLength={6}
            secureTextEntry
          />
        </View>

        <TouchableOpacity
          style={[styles.submitButton, isLoading && styles.disabledButton]}
          onPress={handleSetPassword}
          disabled={isLoading}
        >
          <Text style={styles.submitButtonText}>
            {isLoading ? "注册中..." : "完成注册"}
          </Text>
        </TouchableOpacity>
      </View>

      <Modal
        visible={dialogVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDialogVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{dialogTitle}</Text>
            <Text style={styles.modalMessage}>{dialogMessage}</Text>
            <TouchableOpacity
              style={styles.modalButton}
              onPress={() => setDialogVisible(false)}
            >
              <Text style={styles.modalButtonText}>我知道了</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: "#f8f9fa",
    paddingHorizontal: 30,
    paddingTop: Platform.OS === "ios" ? 60 : 40,
    paddingBottom: 40,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 30,
  },
  backButton: {
    padding: 10,
  },
  backButtonText: {
    fontSize: 18,
    color: "#007AFF",
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#2c3e50",
  },
  placeholder: {
    width: 60,
  },
  infoContainer: {
    backgroundColor: "#e6f0ff",
    padding: 15,
    borderRadius: 12,
    marginBottom: 30,
  },
  infoText: {
    fontSize: 16,
    color: "#007AFF",
    textAlign: "center",
  },
  formContainer: {
    flex: 1,
  },
  inputContainer: {
    marginBottom: 25,
  },
  label: {
    fontSize: 16,
    fontWeight: "600",
    color: "#2c3e50",
    marginBottom: 10,
  },
  input: {
    backgroundColor: "white",
    borderWidth: 2,
    borderColor: "#e1e8ed",
    borderRadius: 12,
    padding: 15,
    fontSize: 18,
    color: "#2c3e50",
  },
  hint: {
    fontSize: 14,
    color: "#999",
    marginTop: 8,
  },
  submitButton: {
    backgroundColor: "#34C759",
    paddingVertical: 18,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 30,
  },
  submitButtonText: {
    color: "white",
    fontSize: 20,
    fontWeight: "bold",
  },
  disabledButton: {
    backgroundColor: "#ccc",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  modalContent: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#2c3e50",
    marginBottom: 10,
  },
  modalMessage: {
    fontSize: 16,
    color: "#4a4a4a",
    lineHeight: 24,
    marginBottom: 18,
  },
  modalButton: {
    alignSelf: "flex-end",
    backgroundColor: "#007AFF",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  modalButtonText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "600",
  },
});
