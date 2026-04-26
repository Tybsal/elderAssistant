// @ts-nocheck
import { IconSymbol } from "@/components/ui/IconSymbol";
import { useNavigation } from "@react-navigation/native";
import { useRouter } from "expo-router";
import * as Speech from "expo-speech";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { getApiUrl, getJsonHeaders } from "@/services/apiConfig";
import { getAuthToken } from "@/services/authService";

const API_BASE_URL = getApiUrl("/api/help");

export default function RemoteHelpScreen() {
  const router = useRouter();
  const navigation = useNavigation();

  React.useLayoutEffect(() => {
    if (navigation?.setOptions) {
      navigation.setOptions({
        headerTitle: "远程协助",
        headerTitleAlign: "center",
        headerLeft: () => (
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.replace("/(tabs)/home")}
            activeOpacity={0.8}
          >
            <IconSymbol size={24} name="chevron.left" color="#007AFF" />
            <Text style={styles.backButtonText}>返回</Text>
          </TouchableOpacity>
        ),
        headerBackVisible: false,
      });
    }
  }, [navigation, router]);

  const [userInput, setUserInput] = useState("");
  const [helpSteps, setHelpSteps] = useState(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [loading, setLoading] = useState(false);

  const [speechRate, setSpeechRate] = useState(0.8);
  const getRateText = () => {
    if (speechRate <= 0.6) return "极慢";
    if (speechRate <= 0.8) return "慢速";
    if (speechRate <= 1.0) return "正常";
    return "快速";
  };

  const callBackendAI = async () => {
    if (!userInput.trim()) {
      Alert.alert("提示", "请先输入你的需求（比如：帮我缴100元话费）");
      return;
    }

    Keyboard.dismiss();

    setLoading(true);
    setHelpSteps(null);

    try {
      console.log("调用后端API生成步骤");
      const token = await getAuthToken();

      const response = await fetch(`${API_BASE_URL}/generate-steps`, {
        method: 'POST',
        headers: getJsonHeaders(token),
        body: JSON.stringify({ user_input: userInput }),
      });

      if (!response.ok) {
        throw new Error(`API调用失败: ${response.status}`);
      }

      const data = await response.json();
      console.log("后端API响应:", data);

      if (data.steps && data.steps.length > 0) {
        setHelpSteps({
          title: `AI操作指引（${userInput}）`,
          steps: data.steps,
        });
      } else {
        throw new Error("AI未生成有效步骤");
      }
    } catch (error) {
      console.error("后端API调用失败：", error);
      Alert.alert(
        "AI生成失败",
        `错误原因：${error.message || "网络异常"}
        请检查后端服务是否正常运行`,
        [{ text: "确定" }]
      );
    } finally {
      setLoading(false);
    }
  };

  const speakSteps = () => {
    if (!helpSteps || helpSteps.steps.length === 0) {
      Alert.alert("提示", "请先生成AI操作步骤");
      return;
    }

    if (isSpeaking) {
      Speech.stop();
    }

    const speakContent = `我来教你${userInput}的步骤：${helpSteps.steps.join("，然后")}`;

    Speech.speak(speakContent, {
      language: "zh-CN",
      rate: speechRate,
      pitch: 1.0,
      volume: 1.0,
      onDone: () => setIsSpeaking(false),
      onStart: () => setIsSpeaking(true),
    });
    setIsSpeaking(true);
  };

  const stopSpeaking = () => {
    Speech.stop();
    setIsSpeaking(false);
  };

  const clearInput = () => {
    setUserInput("");
    setHelpSteps(null);
    stopSpeaking();
  };

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>AI语音远程协助</Text>
        <Text style={styles.subtitle}>输入需求，AI生成操作步骤</Text>

        <View style={styles.inputWrapper}>
          <TextInput
            style={styles.inputBox}
            placeholder="请输入你的需求（比如：帮我缴100元话费、调大字体）"
            placeholderTextColor="#999"
            value={userInput}
            onChangeText={setUserInput}
            multiline={true}
            numberOfLines={3}
            fontSize={18}
            textAlignVertical="top"
          />
          <TouchableOpacity style={styles.clearBtn} onPress={clearInput}>
            <Text style={styles.clearBtnText}>清空</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.btnGroup}>
          <TouchableOpacity
            style={[styles.generateBtn, loading && styles.generateBtnDisabled]}
            onPress={callBackendAI}
            disabled={loading}
          >
            {loading ? (
              <>
                <ActivityIndicator size="small" color="#fff" />
                <Text style={styles.btnText}> 生成中...</Text>
              </>
            ) : (
              <Text style={styles.btnText}>生成操作步骤</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.speakBtn, !helpSteps && styles.btnDisabled]}
            onPress={speakSteps}
            disabled={!helpSteps}
          >
            <Text style={styles.btnText}>
              {isSpeaking ? "正在播报..." : "语音播报步骤"}
            </Text>
          </TouchableOpacity>
        </View>

        {helpSteps && (
          <View style={styles.rateControlWrapper}>
            <Text style={styles.rateLabel}>当前语速：{getRateText()}</Text>
            <View style={styles.rateQuickBtns}>
              <TouchableOpacity
                style={[
                  styles.rateQuickBtn,
                  speechRate <= 0.6 && styles.rateQuickBtnActive,
                ]}
                onPress={() => setSpeechRate(0.5)}
              >
                <Text
                  style={[
                    styles.rateQuickBtnText,
                    speechRate <= 0.6 && styles.rateQuickBtnTextActive,
                  ]}
                >
                  极慢
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.rateQuickBtn,
                  speechRate > 0.6 &&
                    speechRate <= 0.8 &&
                    styles.rateQuickBtnActive,
                ]}
                onPress={() => setSpeechRate(0.8)}
              >
                <Text
                  style={[
                    styles.rateQuickBtnText,
                    speechRate > 0.6 &&
                      speechRate <= 0.8 &&
                      styles.rateQuickBtnTextActive,
                  ]}
                >
                  慢速
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.rateQuickBtn,
                  speechRate > 0.8 &&
                    speechRate <= 1.0 &&
                    styles.rateQuickBtnActive,
                ]}
                onPress={() => setSpeechRate(1.0)}
              >
                <Text
                  style={[
                    styles.rateQuickBtnText,
                    speechRate > 0.8 &&
                      speechRate <= 1.0 &&
                      styles.rateQuickBtnTextActive,
                  ]}
                >
                  正常
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.rateQuickBtn,
                  speechRate > 1.0 && styles.rateQuickBtnActive,
                ]}
                onPress={() => setSpeechRate(1.2)}
              >
                <Text
                  style={[
                    styles.rateQuickBtnText,
                    speechRate > 1.0 && styles.rateQuickBtnTextActive,
                  ]}
                >
                  快速
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {isSpeaking && (
          <TouchableOpacity style={styles.stopBtn} onPress={stopSpeaking}>
            <Text style={styles.stopBtnText}>停止语音播报</Text>
          </TouchableOpacity>
        )}

        {helpSteps && (
          <ScrollView
            style={styles.stepsBox}
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.stepsTitle}>{helpSteps.title}</Text>
            {helpSteps.steps.map((step, index) => (
              <View style={styles.stepItem} key={index}>
                <Text style={styles.stepNum}>{index + 1}</Text>
                <Text style={styles.stepText}>{step}</Text>
              </View>
            ))}
          </ScrollView>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
    backgroundColor: "#f8f9fa",
  },
  title: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#2c3e50",
    textAlign: "center",
    alignSelf: "center",
    width: "100%",
    marginTop: 20,
    marginBottom: 20,
  },
  subtitle: {
    fontSize: 16,
    color: "#666",
    textAlign: "center",
    marginBottom: 20,
  },
  inputWrapper: {
    flexDirection: "row",
    marginBottom: 20,
    gap: 10,
  },
  inputBox: {
    flex: 1,
    backgroundColor: "#fff",
    padding: 15,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e1e8ed",
    minHeight: 100,
  },
  clearBtn: {
    backgroundColor: "#dc3545",
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  clearBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  btnGroup: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 15,
  },
  generateBtn: {
    backgroundColor: "#28a745",
    padding: 20,
    borderRadius: 10,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
    flex: 1,
  },
  speakBtn: {
    backgroundColor: "#007AFF",
    padding: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    flex: 1,
  },
  btnDisabled: {
    backgroundColor: "#6c757d",
    opacity: 0.7,
  },
  generateBtnDisabled: {
    backgroundColor: "#6c757d",
  },
  btnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
    marginLeft: 8,
  },
  stopBtn: {
    backgroundColor: "#dc3545",
    padding: 15,
    borderRadius: 10,
    alignItems: "center",
    marginBottom: 20,
  },
  stopBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  stepsBox: {
    backgroundColor: "#fff",
    padding: 20,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e1e8ed",
    marginBottom: 20,
    maxHeight: 350,
  },
  stepsTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#2c3e50",
    marginBottom: 15,
  },
  stepItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 15,
  },
  stepNum: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#007AFF",
    width: 35,
    textAlign: "center",
  },
  stepText: {
    fontSize: 19,
    color: "#333",
    lineHeight: 26,
    flex: 1,
    marginLeft: 5,
  },
  rateControlWrapper: {
    backgroundColor: "#fff",
    padding: 15,
    borderRadius: 10,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#e1e8ed",
  },
  rateLabel: {
    fontSize: 18,
    color: "#333",
    marginBottom: 10,
    textAlign: "center",
    fontWeight: "600",
  },
  rateQuickBtns: {
    flexDirection: "row",
    justifyContent: "space-around",
    gap: 10,
  },
  rateQuickBtn: {
    backgroundColor: "#e1e8ed",
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: 8,
    flex: 1,
    alignItems: "center",
  },
  rateQuickBtnActive: {
    backgroundColor: "#007AFF",
  },
  rateQuickBtnText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
  },
  rateQuickBtnTextActive: {
    color: "#fff",
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 15,
    paddingVertical: 10,
  },
  backButtonText: {
    fontSize: 18,
    color: "#007AFF",
    marginLeft: 5,
    fontWeight: "600",
  },
});
