// @ts-nocheck
import { IconSymbol } from "@/components/ui/IconSymbol";
import { Language, translations } from "@/constants/i18n";
import {
  playAudioSmartWithDialect,
  stopAudioPlayback,
  stopSpeaking,
} from "@/services/audioService";
import {
  ImageResult,
  pickImageFromLibrary,
  takePhotoWithCamera,
} from "@/services/imageService";
import { getApiUrl, getJsonHeaders } from "@/services/apiConfig";
import { getAuthToken } from "@/services/authService";
import { getLanguage } from "@/services/storageService";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

const API_BASE_URL = getApiUrl("/api/reader");

export default function ReaderScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const [selectedImage, setSelectedImage] = useState<ImageResult | null>(null);
  const [aiSummary, setAiSummary] = useState<string>("");
  const [rawText, setRawText] = useState<string>("");
  const [detectedType, setDetectedType] = useState<string>("");
  const [keyPoints, setKeyPoints] = useState<string[]>([]);
  const [riskTips, setRiskTips] = useState<string[]>([]);
  const [audioBase64, setAudioBase64] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [language, setLanguage] = useState<Language>("zh");

  React.useLayoutEffect(() => {
    if (navigation?.setOptions) {
      navigation.setOptions({
        headerTitle: "阅读器",
        headerTitleAlign: "center",
        headerLeft: () => (
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => {
              router.replace("/(tabs)/home");
            }}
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

  const t = (key: string): string => {
    const keys = key.split(".");
    let value: any = translations[language];

    for (const k of keys) {
      if (value && typeof value === "object" && k in value) {
        value = value[k];
      } else {
        return key;
      }
    }

    return typeof value === "string" ? value : key;
  };

  useEffect(() => {
    loadLanguage();
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadLanguage();
    }, []),
  );

  const loadLanguage = async () => {
    try {
      const userLanguage = await getLanguage();
      setLanguage(userLanguage);
    } catch (error) {
      console.error("加载语言设置失败:", error);
      setLanguage("zh");
    }
  };

  const handlePickImage = async () => {
    if (isLoading) return;

    try {
      const result = await pickImageFromLibrary();
      if (result) {
        setSelectedImage(result);
        await processImage(result.base64);
      }
    } catch (error) {
      console.error("选择图片失败:", error);
      if (error instanceof Error && !error.message.includes("权限")) {
        Alert.alert(t("home.error"), error.message);
      }
    }
  };

  const handleTakePhoto = async () => {
    if (isLoading) return;

    try {
      const result = await takePhotoWithCamera();
      if (result) {
        setSelectedImage(result);
        await processImage(result.base64);
      }
    } catch (error) {
      console.error("拍摄照片失败:", error);
      if (error instanceof Error && !error.message.includes("权限")) {
        Alert.alert(t("home.error"), error.message);
      }
    }
  };

  const processImage = async (base64Image: string) => {
    setIsLoading(true);
    setAiSummary("");
    setRawText("");
    setDetectedType("");
    setKeyPoints([]);
    setRiskTips([]);
    setAudioBase64("");

    try {
      console.log("调用后端API分析图片");
      const token = await getAuthToken();

      const response = await fetch(`${API_BASE_URL}/analyze-image`, {
        method: 'POST',
        headers: getJsonHeaders(token),
        body: JSON.stringify({
          image_base64: base64Image,
          language: language,
          dialect: "standard",
        }),
      });

      if (!response.ok) {
        throw new Error(`API调用失败: ${response.status}`);
      }

      const data = await response.json();
      console.log("后端API响应摘要:", {
        detected_type: data?.detected_type,
        has_raw_text: Boolean(data?.raw_text),
        raw_text_length: (data?.raw_text || "").length,
        has_summary: Boolean(data?.summary),
        message: data?.message,
      });

      const nextSummary = typeof data?.summary === "string" ? data.summary : "";
      const nextRawText = typeof data?.raw_text === "string" ? data.raw_text : "";

      if (!nextSummary && !nextRawText) {
        throw new Error(data?.message || "API返回了空响应");
      }

      setAiSummary(nextSummary);
      setRawText(nextRawText);
      setDetectedType(data?.detected_type || "");
      setKeyPoints(Array.isArray(data?.key_points) ? data.key_points : []);
      setRiskTips(Array.isArray(data?.risk_tips) ? data.risk_tips : []);
      if (data?.audio_base64) {
        setAudioBase64(data.audio_base64);
      }
    } catch (error) {
      console.error("AI分析失败:", error);
      let errorMessage =
        language === "en"
          ? "Analysis failed, please try again"
          : "AI分析失败，请重试";

      if (error instanceof Error) {
        if (error.message.includes("API") || error.message.includes("network")) {
          errorMessage =
            language === "en"
              ? "Network error, please check backend service"
              : "网络错误，请检查后端服务是否正常运行";
        } else {
          errorMessage = error.message;
        }
      }

      Alert.alert(t("home.error"), errorMessage);
      setAiSummary(
        language === "en"
          ? "Analysis failed, please try again"
          : "分析失败，请重试",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handlePlayAudio = async () => {
    try {
      if (isPlaying) {
        await stopAudioPlayback();
        stopSpeaking();
        setIsPlaying(false);
      } else {
        console.log("开始播放音频...");
        console.log("音频Base64数据长度:", audioBase64.length);

        const textForPlayback =
          rawText && rawText.trim().length > 0 ? rawText : aiSummary;
        await playAudioSmartWithDialect(audioBase64, textForPlayback, language, "standard");
        console.log("音频播放成功");
        setIsPlaying(true);
        setTimeout(() => setIsPlaying(false), 8000);
      }
    } catch (error) {
      console.error("音频播放错误:", error);

      let errorMessage = language === "en" ? "Playback failed" : "播放失败";
      if (error instanceof Error) {
        if (
          error.message.includes("没有可播放的内容") ||
          error.message.includes("no playable content")
        ) {
          errorMessage =
            language === "en"
              ? "No audio content to play"
              : "没有可播放的音频内容";
        } else if (
          error.message.includes("网络") ||
          error.message.includes("network")
        ) {
          errorMessage =
            language === "en"
              ? "Network issue, please check your connection"
              : "网络问题，请检查网络连接后重试";
        } else {
          errorMessage = error.message;
        }
      }

      Alert.alert(t("home.error"), errorMessage);
      setIsPlaying(false);
    }
  };

  const resetAll = () => {
    setSelectedImage(null);
    setAiSummary("");
    setRawText("");
    setDetectedType("");
    setKeyPoints([]);
    setRiskTips([]);
    setAudioBase64("");
    stopAudioPlayback();
    stopSpeaking();
    setIsPlaying(false);
  };


  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.title}>{t("home.title")}</Text>

        <View style={styles.imageSection}>
          <View style={styles.buttonRow}>
            <TouchableOpacity
              style={[styles.primaryButton, isLoading && styles.disabledButton]}
              onPress={handlePickImage}
              disabled={isLoading}
            >
              <Text
                style={[
                  styles.buttonText,
                  isLoading && styles.disabledButtonText,
                ]}
              >
                {t("home.pickImage")}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.primaryButton, isLoading && styles.disabledButton]}
              onPress={handleTakePhoto}
              disabled={isLoading}
            >
              <Text
                style={[
                  styles.buttonText,
                  isLoading && styles.disabledButtonText,
                ]}
              >
                {t("home.takePhoto")}
              </Text>
            </TouchableOpacity>
          </View>

          {selectedImage && (
            <View style={styles.imageContainer}>
              <Image
                source={{ uri: selectedImage.uri }}
                style={styles.selectedImage}
                resizeMode="contain"
              />
            </View>
          )}
        </View>

        {isLoading && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#007AFF" />
            <Text style={styles.loadingText}>{t("home.processing")}</Text>
          </View>
        )}

        {(aiSummary || rawText) && (
          <View style={styles.textSection}>
            <Text style={styles.sectionTitle}>{t("home.aiSummary")}</Text>
            <View style={styles.textContainer}>
              {!!detectedType && (
                <Text style={styles.metaText}>识别类型：{detectedType}</Text>
              )}
              {!!aiSummary && <Text style={styles.summaryText}>{aiSummary}</Text>}
              {!!rawText && (
                <View style={styles.extraBlock}>
                  <Text style={styles.extraTitle}>完整识别原文</Text>
                  <Text style={styles.rawText}>{rawText}</Text>
                </View>
              )}
              {keyPoints.length > 0 && (
                <View style={styles.extraBlock}>
                  <Text style={styles.extraTitle}>关键信息</Text>
                  {keyPoints.map((point, idx) => (
                    <Text key={`${point}-${idx}`} style={styles.extraItem}>
                      • {point}
                    </Text>
                  ))}
                </View>
              )}
              {riskTips.length > 0 && (
                <View style={styles.extraBlock}>
                  <Text style={styles.extraTitle}>风险提醒</Text>
                  {riskTips.map((tip, idx) => (
                    <Text key={`${tip}-${idx}`} style={styles.extraItem}>
                      • {tip}
                    </Text>
                  ))}
                </View>
              )}
            </View>
          </View>
        )}

        {(aiSummary || audioBase64) && (
          <View style={styles.controlSection}>
            <TouchableOpacity
              style={[styles.playButton, isPlaying && styles.playButtonActive]}
              onPress={handlePlayAudio}
            >
              <Text style={styles.playButtonText}>
                {isPlaying ? t("home.stopAudio") : t("home.playAudio")}
              </Text>
            </TouchableOpacity>

            {isPlaying && (
              <TouchableOpacity
                style={styles.stopButton}
                onPress={async () => {
                  try {
                    await stopAudioPlayback();
                    stopSpeaking();
                    setIsPlaying(false);
                  } catch (error) {
                    console.error("停止播放错误:", error);
                    setIsPlaying(false);
                  }
                }}
              >
                <Text style={styles.stopButtonText}>{t("home.stopAudio")}</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {selectedImage && (
          <View style={styles.resetSection}>
            <TouchableOpacity style={styles.resetButton} onPress={resetAll}>
              <Text style={styles.resetButtonText}>
                🔄 {language === "en" ? "Reset" : "重新开始"}
              </Text>
            </TouchableOpacity>
          </View>
        )}

      </ScrollView>

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8f9fa",
  },
  scrollContent: {
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 32,
    fontWeight: "bold",
    textAlign: "center",
    alignSelf: "center",
    width: "100%",
    marginTop: 20,
    marginBottom: 20,
    color: "#2c3e50",
  },
  warningContainer: {
    backgroundColor: "#fff3cd",
    padding: 15,
    borderRadius: 12,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#ffeaa7",
  },
  warningText: {
    fontSize: 18,
    color: "#856404",
    textAlign: "center",
    fontWeight: "600",
  },
  imageSection: {
    marginBottom: 30,
  },
  sectionTitle: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 15,
    color: "#2c3e50",
  },
  buttonRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 15,
  },
  primaryButton: {
    flex: 1,
    backgroundColor: "#007AFF",
    paddingVertical: 20,
    paddingHorizontal: 15,
    borderRadius: 12,
    alignItems: "center",
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  buttonText: {
    color: "white",
    fontSize: 20,
    fontWeight: "bold",
  },
  imageContainer: {
    marginTop: 20,
    alignItems: "center",
  },
  selectedImage: {
    width: 300,
    height: 200,
    borderRadius: 12,
  },
  loadingContainer: {
    alignItems: "center",
    marginVertical: 30,
  },
  loadingText: {
    fontSize: 18,
    color: "#666",
    marginTop: 10,
  },
  textSection: {
    marginBottom: 30,
  },
  textContainer: {
    backgroundColor: "white",
    padding: 20,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e1e8ed",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.22,
    shadowRadius: 2.22,
  },
  summaryText: {
    fontSize: 20,
    lineHeight: 30,
    color: "#2c3e50",
  },
  metaText: {
    fontSize: 14,
    color: "#6c757d",
    marginBottom: 8,
  },
  extraBlock: {
    marginTop: 12,
  },
  extraTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#2c3e50",
    marginBottom: 4,
  },
  extraItem: {
    fontSize: 16,
    lineHeight: 24,
    color: "#2c3e50",
  },
  rawText: {
    fontSize: 16,
    lineHeight: 26,
    color: "#2c3e50",
  },
  controlSection: {
    marginBottom: 30,
    alignItems: "center",
  },
  playButton: {
    backgroundColor: "#28a745",
    paddingVertical: 20,
    paddingHorizontal: 40,
    borderRadius: 12,
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  playButtonActive: {
    backgroundColor: "#dc3545",
  },
  playButtonText: {
    color: "white",
    fontSize: 22,
    fontWeight: "bold",
  },
  stopButton: {
    backgroundColor: "#dc3545",
    paddingVertical: 15,
    paddingHorizontal: 30,
    borderRadius: 12,
    marginTop: 10,
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  stopButtonText: {
    color: "white",
    fontSize: 18,
    fontWeight: "bold",
  },
  resetSection: {
    alignItems: "center",
    marginBottom: 20,
  },
  resetButton: {
    backgroundColor: "#6c757d",
    paddingVertical: 15,
    paddingHorizontal: 30,
    borderRadius: 12,
  },
  resetButtonText: {
    color: "white",
    fontSize: 18,
    fontWeight: "bold",
  },
  disabledButton: {
    backgroundColor: "#cccccc",
    elevation: 0,
    shadowOpacity: 0,
  },
  disabledButtonText: {
    color: "#666666",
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
