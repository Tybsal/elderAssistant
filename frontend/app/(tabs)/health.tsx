import * as Notifications from "expo-notifications";
import React, { useEffect, useState } from "react";
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { IconSymbol } from "@/components/ui/IconSymbol";
import { Language } from "@/constants/i18n";
import { playAudioSmartWithDialect, stopAudioPlayback } from "@/services/audioService";
import {
  ImageResult,
  pickImageFromLibrary,
  takePhotoWithCamera,
} from "@/services/imageService";
import {
  deleteMedication,
  isLowStock,
  listMedications,
  Medication,
  parseMedicationFromImage,
  recordIntake,
  saveMedication,
} from "@/services/medicationService";
import {
  cancelAllNotifications,
  initializeNotificationChannel,
  requestNotificationPermissions,
  scheduleDailyReminder,
} from "@/services/notificationService";
import { getLanguage } from "@/services/storageService";
import { useRouter } from "expo-router";

import { useNavigation } from "@react-navigation/native";

export default function HealthScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const [language, setLanguage] = useState<Language>("zh");

  const [selectedImage, setSelectedImage] = useState<ImageResult | null>(null);
  const [medications, setMedications] = useState<Medication[]>([]);
  const [currentEditing, setCurrentEditing] = useState<Medication | null>(null);
  const [isRecognizing, setIsRecognizing] = useState<boolean>(false);

  React.useLayoutEffect(() => {
    if (navigation?.setOptions) {
      navigation.setOptions({
        headerTitle: "健康",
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

  useEffect(() => {
    (async () => {
      const lang = await getLanguage();
      setLanguage(lang || "zh");

      await initializeNotificationChannel();
      const ok = await requestNotificationPermissions();
      if (!ok) {
        Alert.alert("提醒权限", "未授予通知权限，定时提醒功能将不可用。");
      }

      // 前台收到通知 -> 尝试语音播报
      Notifications.addNotificationReceivedListener(async (event) => {
        const tag = (event.request.content.data as any)?.tag;
        const msg = event.request.content.body;
        if (tag === "medicationReminder" && msg) {
          try {
              await playAudioSmartWithDialect("", msg, language, "standard");
          } catch {
            // 降级TTS
              await playAudioSmartWithDialect("", msg, language, "standard");
          }
        }
      });

      // 用户点击通知进入 -> 语音播报
      Notifications.addNotificationResponseReceivedListener(
        async (response) => {
          const data = response.notification.request.content.data as any;
          const msg = response.notification.request.content.body;
          if (data?.tag === "medicationReminder" && msg) {
            try {
              await playAudioSmartWithDialect("", msg, language, "standard");
            } catch {
              await playAudioSmartWithDialect("", msg, language, "standard");
            }
          }
        },
      );

      const list = await listMedications();
      setMedications(list);
    })();

    return () => {
      stopAudioPlayback();
    };
  }, [language]);

  const handleTakePhoto = async () => {
    try {
      const img = await takePhotoWithCamera();
      if (img) setSelectedImage(img);
    } catch (e: any) {
      Alert.alert("拍照失败", e?.message || "请检查相机权限后重试");
    }
  };

  const handlePickImage = async () => {
    try {
      const img = await pickImageFromLibrary();
      if (img) setSelectedImage(img);
    } catch (e: any) {
      Alert.alert("选择失败", e?.message || "请检查相册权限后重试");
    }
  };

  const handleRecognizeAndSave = async () => {
    if (!selectedImage?.base64) {
      Alert.alert("提示", "请先拍照或选择药盒图片");
      return;
    }
    setIsRecognizing(true);
    try {
      const parsed = await parseMedicationFromImage(
        selectedImage.base64,
        language,
      );
      const med: Medication = {
        id: `${Date.now()}_${Math.floor(Math.random() * 100000)}`,
        name: parsed.name || "",
        expiryDate: parsed.expiryDate,
        dosagePerTime: parsed.dosagePerTime,
        timesPerDay: parsed.timesPerDay ?? 1, // 仅在 undefined/null 时默认 1
        totalCount: parsed.totalCount ?? 0, // 仅在 undefined/null 时默认 0
        remainingCount: parsed.totalCount ?? 0,
        reminderTimes: ["08:00", "20:00"],
      };
      setCurrentEditing(med);
      Alert.alert("识别完成", "请确认或补充信息后点击保存");
    } catch (e: any) {
      Alert.alert("识别失败", e?.message || "解析失败，请手动录入");
      setCurrentEditing({
        id: `${Date.now()}_${Math.floor(Math.random() * 100000)}`,
        name: "",
        timesPerDay: 1,
        totalCount: 0,
        remainingCount: 0,
        reminderTimes: ["08:00", "20:00"],
      } as Medication);
    } finally {
      setIsRecognizing(false);
    }
  };

  const handleSaveMedication = async () => {
    if (!currentEditing) return;
    if (!currentEditing.name) {
      Alert.alert("校验失败", "请填写药品名称");
      return;
    }
    try {
      await saveMedication(currentEditing);
      const list = await listMedications();
      setMedications(list);
      setCurrentEditing(null);
      Alert.alert("成功", "已保存药品信息");
    } catch (error: any) {
      Alert.alert("保存失败", error?.message || "保存药品失败，请稍后重试");
    }
  };

  const handleDeleteMedication = async (id: string) => {
    await deleteMedication(id);
    const list = await listMedications();
    setMedications(list);
  };

  const parseHourMinute = (hhmm: string): { hour: number; minute: number } => {
    const m = hhmm.match(/^(\d{1,2}):(\d{2})$/);
    const hour = m ? Math.min(23, Math.max(0, parseInt(m[1], 10))) : 8;
    const minute = m ? Math.min(59, Math.max(0, parseInt(m[2], 10))) : 0;
    return { hour, minute };
  };

  const buildReminderText = (med: Medication): string => {
    const name = med.name || "药品";
    const doseText = med.dosagePerTime ? `每次${med.dosagePerTime}` : "";
    // timesPerDay 未设置时，使用提醒时间数量或默认 1 次
    const times =
      typeof med.timesPerDay === "number" && med.timesPerDay > 0
        ? med.timesPerDay
        : med.reminderTimes?.length || 1;
    const timesText = `每日${times}次`;
    return `该吃${name}了${doseText ? `，${doseText}` : ""}，${timesText}。`;
  };

  const handleScheduleReminders = async (med: Medication) => {
    const ok = await requestNotificationPermissions();
    if (!ok) {
      Alert.alert("权限需要", "请先开启通知权限");
      return;
    }
    const ids: string[] = [];
    for (const t of med.reminderTimes || []) {
      const { hour, minute } = parseHourMinute(t);
      const id = await scheduleDailyReminder({
        id: `${med.id}_${t}`,
        hour,
        minute,
        title: "用药提醒",
        body: buildReminderText(med),
        data: { medId: med.id },
      });
      ids.push(id);
    }
    // 组件未维护 scheduledIds 状态，无需保存
    Alert.alert("成功", "已开启每天定时提醒");
  };

  const handleCancelReminders = async () => {
    await cancelAllNotifications();
    // setScheduledIds([]); // 组件内部未维护 scheduledIds 状态，此行可删除
    Alert.alert("已取消", "已取消所有用药提醒");
  };

  const handleRecordIntake = async (id: string) => {
    await recordIntake(id);
    const list = await listMedications();
    setMedications(list);
    const med = list.find((m) => m.id === id);
    if (med && isLowStock(med)) {
      // 低库存提醒一次
      await scheduleDailyReminder({
        id: `${id}_lowstock`,
        hour: new Date().getHours(),
        minute: (new Date().getMinutes() + 1) % 60,
        title: "药量预警",
        body: `家人您好，${med.name}快吃完了，请尽快购买或补充。`,
        data: { medId: id, type: "lowStock" },
      });
      Alert.alert("药量预警", "已发送预警通知");
    }
  };

  const testVoiceBroadcast = async (med: Medication) => {
    const msg = buildReminderText(med);
    await playAudioSmartWithDialect("", msg, language, "standard");
  };

  const updateEditingField = (key: keyof Medication, val: any) => {
    if (!currentEditing) return;
    setCurrentEditing({ ...currentEditing, [key]: val });
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.title}>
          医疗健康 · 拍照存药 / 定时提醒 / 药量预警
        </Text>

        {/* 拍照与识别 */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>拍照存药</Text>
          <View style={styles.buttonRow}>
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={handleTakePhoto}
              disabled={isRecognizing}
            >
              <Text style={styles.primaryButtonText}>拍照</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={handlePickImage}
              disabled={isRecognizing}
            >
              <Text style={styles.secondaryButtonText}>从相册选择</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.testButton}
              onPress={handleRecognizeAndSave}
              disabled={isRecognizing || !selectedImage}
            >
              <Text style={styles.testButtonText}>
                {isRecognizing ? "识别中..." : "识别并填写"}
              </Text>
            </TouchableOpacity>
          </View>
          {selectedImage && (
            <View style={styles.imageContainer}>
              <Image
                source={{ uri: selectedImage.uri }}
                style={styles.selectedImage}
              />
            </View>
          )}

          {/* 编辑与保存 */}
          {currentEditing && (
            <View style={styles.editorContainer}>
              <Text style={styles.sectionSubTitle}>填充或修正识别结果</Text>

              <TextInput
                style={styles.input}
                placeholder="药品名称"
                value={currentEditing.name}
                onChangeText={(v) => updateEditingField("name", v)}
              />
              <TextInput
                style={styles.input}
                placeholder="有效期(YYYY-MM-DD)"
                value={currentEditing.expiryDate || ""}
                onChangeText={(v) => updateEditingField("expiryDate", v)}
              />
              <TextInput
                style={styles.input}
                placeholder="每次服用剂量(如1片/5ml)"
                value={currentEditing.dosagePerTime || ""}
                onChangeText={(v) => updateEditingField("dosagePerTime", v)}
              />
              <TextInput
                style={styles.input}
                placeholder="每日次数(数字)"
                keyboardType="numeric"
                value={
                  currentEditing.timesPerDay != null
                    ? String(currentEditing.timesPerDay)
                    : ""
                } // 允许空
                onChangeText={(v) =>
                  updateEditingField(
                    "timesPerDay",
                    v === "" ? undefined : parseInt(v, 10),
                  )
                } // 不强制 1
              />
              <TextInput
                style={styles.input}
                placeholder="总数量(数字)"
                keyboardType="numeric"
                value={
                  currentEditing.totalCount != null
                    ? String(currentEditing.totalCount)
                    : ""
                } // 允许空
                onChangeText={(v) =>
                  updateEditingField(
                    "totalCount",
                    v === "" ? undefined : parseInt(v, 10),
                  )
                } // 不强制 0
              />
              <TextInput
                style={styles.input}
                placeholder="剩余数量(数字)"
                keyboardType="numeric"
                value={
                  currentEditing.remainingCount != null
                    ? String(currentEditing.remainingCount)
                    : ""
                } // 允许空
                onChangeText={(v) =>
                  updateEditingField(
                    "remainingCount",
                    v === "" ? undefined : parseInt(v, 10),
                  )
                } // 不强制 0
              />
              <TextInput
                style={styles.input}
                placeholder='提醒时间(逗号分隔，如 "08:00,20:00")'
                value={(currentEditing.reminderTimes || []).join(",")}
                onChangeText={(v) =>
                  updateEditingField(
                    "reminderTimes",
                    v
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  )
                }
              />

              <View style={styles.buttonRow}>
                <TouchableOpacity
                  style={styles.primaryButton}
                  onPress={handleSaveMedication}
                >
                  <Text style={styles.primaryButtonText}>保存</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.dangerButton}
                  onPress={() => setCurrentEditing(null)}
                >
                  <Text style={styles.dangerButtonText}>取消</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        {/* 用药列表与操作 */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>我的药品</Text>
          {medications.map((med) => (
            <View key={med.id} style={styles.medItem}>
              <Text style={styles.medTitle}>{med.name}</Text>
              <Text style={styles.medText}>
                有效期：{med.expiryDate || "未知"}
              </Text>
              <Text style={styles.medText}>
                每次剂量：{med.dosagePerTime || "未知"}
              </Text>
              <Text style={styles.medText}>
                每日次数：{med.timesPerDay ?? 1} 次
              </Text>
              <Text style={styles.medText}>
                剩余/总量：{med.remainingCount || 0} / {med.totalCount || 0}
              </Text>
              <Text style={styles.medText}>
                提醒时间：{(med.reminderTimes || []).join("，")}
              </Text>

              <View style={styles.buttonRow}>
                <TouchableOpacity
                  style={styles.testButton}
                  onPress={() => testVoiceBroadcast(med)}
                >
                  <Text style={styles.testButtonText}>测试提醒语音</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.primaryButton}
                  onPress={() => handleScheduleReminders(med)}
                >
                  <Text style={styles.primaryButtonText}>开启定时提醒</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.secondaryButton}
                  onPress={() => handleRecordIntake(med.id)}
                >
                  <Text style={styles.secondaryButtonText}>记录已服用1次</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.dangerButton}
                  onPress={() => handleDeleteMedication(med.id)}
                >
                  <Text style={styles.dangerButtonText}>删除</Text>
                </TouchableOpacity>
              </View>

              {isLowStock(med) && (
                <View style={styles.warning}>
                  <Text style={styles.warningText}>
                    药品快吃完了，请尽快购买！
                  </Text>
                </View>
              )}
            </View>
          ))}

          {medications.length > 0 && (
            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={handleCancelReminders}
              >
                <Text style={styles.secondaryButtonText}>取消所有提醒</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f8f9fa" },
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
  section: { marginBottom: 24 },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 12,
    color: "#2c3e50",
  },
  sectionSubTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 8,
    color: "#2c3e50",
  },
  buttonRow: { flexDirection: "row", gap: 10, flexWrap: "wrap" },
  primaryButton: {
    backgroundColor: "#007AFF",
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 10,
    alignItems: "center",
  },
  primaryButtonText: { color: "white", fontSize: 16, fontWeight: "bold" },
  secondaryButton: {
    backgroundColor: "#6c757d",
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 10,
    alignItems: "center",
  },
  secondaryButtonText: { color: "white", fontSize: 16, fontWeight: "bold" },
  testButton: {
    backgroundColor: "#28a745",
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 10,
    alignItems: "center",
  },
  testButtonText: { color: "white", fontSize: 16, fontWeight: "bold" },
  dangerButton: {
    backgroundColor: "#dc3545",
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 10,
    alignItems: "center",
  },
  dangerButtonText: { color: "white", fontSize: 16, fontWeight: "bold" },
  imageContainer: { marginTop: 10, alignItems: "center" },
  selectedImage: { width: 260, height: 180, borderRadius: 12 },
  editorContainer: {
    backgroundColor: "#fff",
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e1e8ed",
    marginTop: 12,
  },
  input: {
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#e1e8ed",
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    marginBottom: 10,
  },
  medItem: {
    backgroundColor: "white",
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e1e8ed",
    marginBottom: 12,
  },
  medTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#2c3e50",
    marginBottom: 6,
  },
  medText: { fontSize: 14, color: "#2c3e50", marginBottom: 4 },
  warning: {
    backgroundColor: "#fff3cd",
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#ffeaa7",
    marginTop: 8,
  },
  warningText: { color: "#856404", fontWeight: "600" },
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
