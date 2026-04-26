import { useRouter } from "expo-router";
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
import { sendVerificationCode, verifyCode } from "@/services/authService";

export default function RegisterScreen() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [codeSending, setCodeSending] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [verificationCode, setVerificationCode] = useState<string | null>(null);
  const [dialogVisible, setDialogVisible] = useState(false);
  const [dialogTitle, setDialogTitle] = useState("提示");
  const [dialogMessage, setDialogMessage] = useState("");

  const showDialog = (title: string, message: string) => {
    setDialogTitle(title);
    setDialogMessage(message);
    setDialogVisible(true);
  };

  const handleSendCode = async () => {
    if (!phone.trim()) {
      showDialog("提示", "请输入手机号");
      return;
    }

    if (!/^1[3-9]\d{9}$/.test(phone.trim())) {
      showDialog("提示", "请输入正确的手机号");
      return;
    }

    setCodeSending(true);
    try {
      const response = await sendVerificationCode(phone.trim(), "register");
      if (response.success) {
        if (response.code) {
          setVerificationCode(response.code);
          showDialog("提示", `验证码已发送：${response.code}`);
        } else {
          showDialog("提示", "验证码已发送");
        }
        setCountdown(60);
        const timer = setInterval(() => {
          setCountdown((prev) => {
            if (prev <= 1) {
              clearInterval(timer);
              return 0;
            }
            return prev - 1;
          });
        }, 1000);
      } else {
        const message = response.message || "";
        if (
          message.includes("已注册") ||
          message.includes("已存在") ||
          message.includes("该手机号")
        ) {
          showDialog("提示", "该账号已存在");
          return;
        }
        showDialog("发送失败", message || "验证码发送失败，请稍后重试");
      }
    } catch {
      showDialog("错误", "发送验证码时出现异常，请稍后再试");
    } finally {
      setCodeSending(false);
    }
  };

  const handleNext = async () => {
    if (!phone.trim()) {
      showDialog("提示", "请输入手机号");
      return;
    }
    if (!code.trim()) {
      showDialog("提示", "请输入验证码");
      return;
    }
    if (code.trim().length !== 6) {
      showDialog("提示", "验证码为6位数字");
      return;
    }

    const verifyResult = await verifyCode(phone.trim(), code.trim());
    if (!verifyResult.success) {
      showDialog("提示", "验证码输入错误，请重新输入");
      return;
    }

    router.push({
      pathname: "/auth/set-password",
      params: { phone: phone.trim(), code: code.trim() },
    });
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
        <Text style={styles.title}>注册</Text>
        <View style={styles.placeholder} />
      </View>

      <View style={styles.formContainer}>
        <View style={styles.inputContainer}>
          <Text style={styles.label}>手机号</Text>
          <TextInput
            style={styles.input}
            value={phone}
            onChangeText={setPhone}
            placeholder="请输入手机号"
            placeholderTextColor="#999"
            keyboardType="phone-pad"
            maxLength={11}
          />
        </View>

        <View style={styles.inputContainer}>
          <Text style={styles.label}>验证码</Text>
          <View style={styles.codeRow}>
            <TextInput
              style={[styles.input, styles.codeInput]}
              value={code}
              onChangeText={setCode}
              placeholder="请输入验证码"
              placeholderTextColor="#999"
              keyboardType="number-pad"
              maxLength={6}
            />
            <TouchableOpacity
              style={[styles.codeButton, (countdown > 0 || codeSending) && styles.disabledButton]}
              onPress={handleSendCode}
              disabled={countdown > 0 || codeSending}
            >
              <Text style={styles.codeButtonText}>
                {codeSending ? "发送中..." : countdown > 0 ? `${countdown}s` : "获取验证码"}
              </Text>
            </TouchableOpacity>
          </View>
          {verificationCode && (
            <Text style={styles.verificationCodeText}>
              验证码：{verificationCode}
            </Text>
          )}
        </View>

        <TouchableOpacity
          style={styles.nextButton}
          onPress={handleNext}
        >
          <Text style={styles.nextButtonText}>下一步</Text>
        </TouchableOpacity>

        <View style={styles.tipContainer}>
          <Text style={styles.tipText}>
            注册即表示同意<Text style={styles.tipLink}>《用户协议》</Text>和<Text style={styles.tipLink}>《隐私政策》</Text>
          </Text>
        </View>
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
    marginBottom: 40,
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
  codeRow: {
    flexDirection: "row",
    gap: 10,
  },
  codeInput: {
    flex: 1,
  },
  codeButton: {
    backgroundColor: "#007AFF",
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  codeButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
  },
  disabledButton: {
    backgroundColor: "#ccc",
  },
  verificationCodeText: {
    marginTop: 10,
    fontSize: 16,
    color: "#34C759",
    fontWeight: "600",
  },
  nextButton: {
    backgroundColor: "#007AFF",
    paddingVertical: 18,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 30,
  },
  nextButtonText: {
    color: "white",
    fontSize: 20,
    fontWeight: "bold",
  },
  tipContainer: {
    marginTop: 30,
    alignItems: "center",
  },
  tipText: {
    fontSize: 14,
    color: "#666",
    textAlign: "center",
  },
  tipLink: {
    color: "#007AFF",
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
