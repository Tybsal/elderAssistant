import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Keyboard,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from "react-native";

import { IconSymbol } from "@/components/ui/IconSymbol";
import { Language, translations } from "@/constants/i18n";
import {
  Contact,
  addContact,
  deleteContact,
  getContacts,
  getLanguage,
  getPrimaryContact,
  updateContact,
} from "@/services/storageService";
import { useNavigation } from "@react-navigation/native";
import * as Contacts from "expo-contacts";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { getAuthToken } from "@/services/authService";
import { getApiUrl, getJsonHeaders } from "@/services/apiConfig";

const API_BASE_URL = getApiUrl("/api/contacts");

export default function ContactsScreen() {
  const router = useRouter();
  const navigation = useNavigation();

  const [language, setLanguage] = useState<Language>("zh");
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [primaryContact, setPrimaryContact] = useState<Contact | null>(null);
  const [isAddingContact, setIsAddingContact] = useState<boolean>(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [newContact, setNewContact] = useState({
    id: "",
    name: "",
    phone: "",
    isPrimary: false,
    avatar: "",
  });

  const [recommendedContacts, setRecommendedContacts] = useState<Contact[]>([]);
  const [isLoadingRecommendations, setIsLoadingRecommendations] =
    useState<boolean>(false);
  const [showContactImportModal, setShowContactImportModal] =
    useState<boolean>(false);
  const [importableContacts, setImportableContacts] = useState<any[]>([]);

  React.useLayoutEffect(() => {
    if (navigation?.setOptions) {
      navigation.setOptions({
        headerTitle: "联系家人",
        headerTitleAlign: "center",
        headerLeft: () => (
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.replace("/(tabs)/home")}
            activeOpacity={0.8}
          >
            <IconSymbol size={28} name="chevron.left" color="#007AFF" />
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
      setLanguage(lang);
      await loadContacts();
      await Contacts.requestPermissionsAsync();
    })();
  }, []);

  const loadContacts = async () => {
    const contactsList = await getContacts();
    setContacts(contactsList);
    const primary = await getPrimaryContact();
    setPrimaryContact(primary);
  };

  const tContacts = (key: string): string => {
    const keys = key.split(".");
    let value: any = (translations as any)[language]?.contacts;
    for (const k of keys) {
      if (value && typeof value === "object" && k in value) {
        value = value[k];
      } else {
        return key;
      }
    }
    return typeof value === "string" ? value : key;
  };

  const handleCallPrimaryContact = () => {
    if (!primaryContact) {
      Alert.alert(tContacts("error"), tContacts("noContacts"));
      return;
    }
    handleCallContact(primaryContact);
  };

  const handleCallContact = (contact: Contact) => {
    const phoneNumber = contact.phone;
    Linking.openURL(`tel:${phoneNumber}`).catch(() => {});
  };

  // 上传头像
  const pickImage = async () => {
    const pickerAny = ImagePicker as any;
    const mediaTypes = pickerAny?.MediaType?.images
      ? [pickerAny.MediaType.images]
      : ImagePicker.MediaTypeOptions.Images;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
    });
    if (!result.canceled) {
      setNewContact({ ...newContact, avatar: result.assets[0].uri });
    }
  };

  // 从通讯录选择单个联系人导入
  const importFromContacts = async () => {
    try {
      // 1. 申请权限
      const { status } = await Contacts.requestPermissionsAsync();
      console.log("通讯录权限状态:", status); // 调试用

      if (status !== "granted") {
        Alert.alert("权限不足", "请在手机设置中允许本应用访问通讯录", [
          { text: "取消" },
          {
            text: "去设置",
            onPress: () => {
              // 跳系统设置
              Linking.openSettings().catch(() => {});
            },
          },
        ]);
        return;
      }

      // 2. 新版用 getContactsAsync 读取全部联系人
      const { data } = await Contacts.getContactsAsync({
        fields: [Contacts.Fields.Name, Contacts.Fields.PhoneNumbers],
        pageSize: 500, // 一次读够
      });

      if (!data || data.length === 0) {
        Alert.alert("提示", "通讯录中没有联系人");
        return;
      }

      // 3. 弹出选择列表（你要的“选择后批量/单个导入”）
      const options = data.map((c) => ({
        name: c.name ?? "(无姓名)",
        phone: c.phoneNumbers?.[0]?.number ?? "",
        raw: c,
      }));

      // 过滤有手机号的
      const valid = options.filter((it) => it.phone.trim() !== "");
      if (valid.length === 0) {
        Alert.alert("提示", "通讯录里没有带有效手机号的联系人");
        return;
      }

      // 4. 筛选未导入的联系人
      const existingPhones = contacts.map((c) => c.phone);
      const notImported = valid.filter((item) => {
        const cleanPhone = item.phone.replace(/\s|-|\(|\)|\+86|\+/g, "");
        return !existingPhones.includes(cleanPhone);
      });

      if (notImported.length === 0) {
        Alert.alert("提示", "所有通讯录联系人都已导入");
        return;
      }

      // 5. 显示自定义模态窗口
      setImportableContacts(notImported);
      setShowContactImportModal(true);
    } catch (error) {
      console.error("importFromContacts 异常:", error);
      Alert.alert("错误", "读取通讯录失败：" + String(error));
    }
  };

  // 处理导入联系人
  const handleImportContact = async (item: any) => {
    try {
      // 清洗号码：去空格、横杠、括号
      const cleanPhone = item.phone.replace(/\s|-|\(|\)|\+86|\+/g, "");
      if (!/^1[3-9]\d{9}$/.test(cleanPhone)) {
        Alert.alert("导入失败", "不是有效的11位手机号");
        return;
      }

      // 存入本地联系人
      await addContact({
        id: Date.now().toString(),
        name: item.name,
        phone: cleanPhone,
        isPrimary: false,
        avatar: "",
      });

      Alert.alert("成功", `已导入：${item.name}`);
      setShowContactImportModal(false);
      await loadContacts();
    } catch (e) {
      console.error("导入失败:", e);
      Alert.alert("导入失败", "保存联系人出错");
    }
  };

  const handleSaveContact = async () => {
    if (!newContact.name.trim()) {
      Alert.alert(tContacts("error"), tContacts("enterName"));
      return;
    }
    if (!newContact.phone.trim()) {
      Alert.alert(tContacts("error"), tContacts("enterPhone"));
      return;
    }

    try {
      if (editingContact) {
        const updatedContact = {
          ...editingContact,
          name: newContact.name,
          phone: newContact.phone,
          isPrimary: newContact.isPrimary,
          avatar: newContact.avatar || editingContact.avatar,
        };
        await updateContact(updatedContact);
        Alert.alert("成功", "修改成功");
      } else {
        await addContact({
          id: Date.now().toString(),
          name: newContact.name,
          phone: newContact.phone,
          isPrimary: newContact.isPrimary,
          avatar: newContact.avatar,
        });
        Alert.alert("成功", "添加成功");
      }

      setNewContact({
        id: "",
        name: "",
        phone: "",
        isPrimary: false,
        avatar: "",
      });
      setIsAddingContact(false);
      setEditingContact(null);
      await loadContacts();
    } catch {
      Alert.alert("失败", "保存失败");
    }
  };

  const handleEditContact = (contact: Contact) => {
    setEditingContact(contact);
    setNewContact({
      id: contact.id,
      name: contact.name,
      phone: contact.phone,
      isPrimary: contact.isPrimary || false,
      avatar: contact.avatar || "",
    });
    setIsAddingContact(true);
  };

  const handleDeleteContact = async (contact: Contact) => {
    Alert.alert("确认删除", `确定要删除 ${contact.name} 吗？`, [
      { text: "取消", style: "cancel" },
      {
        text: "删除",
        style: "destructive",
        onPress: async () => {
          await deleteContact(contact.id);
          await loadContacts();
          Alert.alert("成功", "已删除");
        },
      },
    ]);
  };

  // AI推荐
  // AI 智能推荐联系人（更快版本 qwen-turbo）
  const generateRecommendedContacts = async () => {
    setIsLoadingRecommendations(true);
    try {
      const token = await getAuthToken();
      const response = await fetch(`${API_BASE_URL}/recommend`, {
        method: "GET",
        headers: getJsonHeaders(token),
      });

      if (!response.ok) {
        throw new Error(`API调用失败: ${response.status}`);
      }

      const data = await response.json();
      if (data.recommendations && data.recommendations.length > 0) {
        const backendContacts = data.recommendations.map((c: any) => ({
          id: String(c.id),
          name: c.name,
          phone: c.phone,
          isPrimary: c.is_primary,
          avatar: c.avatar || "",
        }));
        setRecommendedContacts(backendContacts);
      } else {
        setRecommendedContacts([]);
      }
    } catch (err) {
      console.error("推荐联系人失败:", err);
      setRecommendedContacts([]);
    } finally {
      setIsLoadingRecommendations(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.title}>一键联系家人</Text>

        {/* 一键紧急呼叫 */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>紧急呼叫</Text>
          <TouchableOpacity
            style={[
              styles.emergencyButton,
              !primaryContact && styles.emergencyButtonDisabled,
            ]}
            onPress={handleCallPrimaryContact}
            disabled={!primaryContact}
          >
            <Text style={styles.emergencyButtonText}>
              {primaryContact
                ? `☎️ 呼叫 ${primaryContact.name}`
                : "请设置主要联系人"}
            </Text>
          </TouchableOpacity>
        </View>

        {/* AI推荐联系人 */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>🤖 AI推荐联系人</Text>
            <TouchableOpacity
              style={[
                styles.secondaryButton,
                isLoadingRecommendations && styles.buttonDisabled,
              ]}
              onPress={generateRecommendedContacts}
              disabled={isLoadingRecommendations}
            >
              {isLoadingRecommendations ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.secondaryButtonText}>生成推荐</Text>
              )}
            </TouchableOpacity>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginTop: 16 }}
          >
            {recommendedContacts.length > 0 ? (
              recommendedContacts.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={styles.recommendCard}
                  onPress={() => handleCallContact(item)}
                >
                  {item.avatar ? (
                    <Image
                      source={{ uri: item.avatar }}
                      style={styles.avatar}
                    />
                  ) : (
                    <View style={styles.avatarCircle}>
                      <Text style={styles.avatarText}>
                        {item.name.slice(0, 1)}
                      </Text>
                    </View>
                  )}
                  <Text style={styles.recommendName}>{item.name}</Text>
                </TouchableOpacity>
              ))
            ) : (
              <View style={{ padding: 20 }}>
                <Text style={styles.tipText}>点击生成推荐，一键拨号更方便</Text>
              </View>
            )}
          </ScrollView>
        </View>

        {/* 联系人管理 */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>📇 联系人管理</Text>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <TouchableOpacity
                style={styles.importBtn}
                onPress={importFromContacts}
              >
                <Text style={styles.btnText}>通讯录导入</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={() => {
                  setIsAddingContact(true);
                  setEditingContact(null);
                  setNewContact({
                    id: "",
                    name: "",
                    phone: "",
                    isPrimary: false,
                    avatar: "",
                  });
                }}
              >
                <Text style={styles.btnText}>添加</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.listCard}>
            {contacts.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.tipText}>暂无联系人</Text>
              </View>
            ) : (
              contacts.map((contact) => (
                <View key={contact.id} style={styles.contactItem}>
                  <View style={styles.contactRow}>
                    {contact.avatar ? (
                      <Image
                        source={{ uri: contact.avatar }}
                        style={styles.smallAvatar}
                      />
                    ) : (
                      <View style={styles.smallAvatarCircle}>
                        <Text style={styles.smallAvatarText}>
                          {contact.name.slice(0, 1)}
                        </Text>
                      </View>
                    )}
                    <View style={{ marginLeft: 16 }}>
                      <Text style={styles.contactName}>{contact.name}</Text>
                      <Text style={styles.contactPhone}>{contact.phone}</Text>
                    </View>
                  </View>
                  <View style={styles.btnsRow}>
                    <TouchableOpacity
                      style={styles.actionBtn}
                      onPress={() => handleCallContact(contact)}
                    >
                      <Text style={styles.actionBtnText}>拨打</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.actionBtn}
                      onPress={() => handleEditContact(contact)}
                    >
                      <Text style={styles.actionBtnText}>编辑</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.actionBtn}
                      onPress={() => handleDeleteContact(contact)}
                    >
                      <Text style={styles.actionBtnText}>删除</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </View>
        </View>
      </ScrollView>

      {/* 添加/编辑弹窗（编辑模式下无导入按钮） */}
      {isAddingContact && (
        <View style={styles.modalOverlay}>
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View style={styles.modalBox}>
              <Text style={styles.modalTitle}>
                {editingContact ? "编辑联系人" : "添加联系人"}
              </Text>

              <TouchableOpacity style={styles.avatarUpload} onPress={pickImage}>
                {newContact.avatar ? (
                  <Image
                    source={{ uri: newContact.avatar }}
                    style={styles.modalAvatar}
                  />
                ) : (
                  <View style={styles.modalAvatarCircle}>
                    <Text style={styles.modalAvatarText}>头像</Text>
                  </View>
                )}
                <Text style={styles.avatarTip}>点击上传头像</Text>
              </TouchableOpacity>

              <TouchableWithoutFeedback>
                <TextInput
                  style={styles.input}
                  placeholder="姓名"
                  value={newContact.name}
                  onChangeText={(text) =>
                    setNewContact({ ...newContact, name: text })
                  }
                />
              </TouchableWithoutFeedback>
              <TouchableWithoutFeedback>
                <TextInput
                  style={styles.input}
                  placeholder="电话"
                  keyboardType="phone-pad"
                  value={newContact.phone}
                  onChangeText={(text) =>
                    setNewContact({ ...newContact, phone: text })
                  }
                />
              </TouchableWithoutFeedback>

              <TouchableOpacity
                style={styles.checkRow}
                onPress={() =>
                  setNewContact({
                    ...newContact,
                    isPrimary: !newContact.isPrimary,
                  })
                }
              >
                <View
                  style={[
                    styles.checkBox,
                    newContact.isPrimary && styles.checkBoxChecked,
                  ]}
                >
                  {newContact.isPrimary && (
                    <Text style={styles.checkIcon}>✓</Text>
                  )}
                </View>
                <Text style={styles.checkLabel}>设为紧急联系人</Text>
              </TouchableOpacity>

              <View style={styles.modalBtns}>
                <TouchableOpacity
                  style={styles.modalCancel}
                  onPress={() => {
                    Keyboard.dismiss();
                    setIsAddingContact(false);
                    setEditingContact(null);
                    setNewContact({
                      id: "",
                      name: "",
                      phone: "",
                      isPrimary: false,
                      avatar: "",
                    });
                  }}
                >
                  <Text style={styles.modalBtnText}>取消</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.modalSave}
                  onPress={() => {
                    Keyboard.dismiss();
                    handleSaveContact();
                  }}
                >
                  <Text style={styles.modalBtnText}>保存</Text>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      )}

      {/* 通讯录导入弹窗 */}
      {showContactImportModal && (
        <View style={styles.modalOverlay}>
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View style={[styles.modalBox, { height: "80%" }]}>
              <Text style={styles.modalTitle}>选择联系人导入</Text>
              <Text style={styles.tipText}>请选择一位未导入的联系人</Text>

              <ScrollView style={{ flex: 1, marginVertical: 10 }}>
                {importableContacts.map((item, idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={styles.contactItem}
                    onPress={() => handleImportContact(item)}
                  >
                    <View style={styles.contactRow}>
                      <View style={styles.smallAvatarCircle}>
                        <Text style={styles.smallAvatarText}>
                          {item.name.slice(0, 1)}
                        </Text>
                      </View>
                      <View style={{ marginLeft: 16 }}>
                        <Text style={styles.contactName}>{item.name}</Text>
                        <Text style={styles.contactPhone}>{item.phone}</Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <TouchableOpacity
                style={styles.importCancelBtn}
                onPress={() => setShowContactImportModal(false)}
              >
                <Text style={styles.modalBtnText}>取消</Text>
              </TouchableOpacity>
            </View>
          </TouchableWithoutFeedback>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f9f9f9" },
  scrollContent: { padding: 24, paddingBottom: 60 },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 24,
  },

  section: { marginBottom: 36 },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionTitle: { fontSize: 20, fontWeight: "bold" },

  // 紧急呼叫
  emergencyButton: {
    backgroundColor: "#e53935",
    padding: 26,
    borderRadius: 18,
    alignItems: "center",
  },
  emergencyButtonDisabled: { backgroundColor: "#aaa" },
  emergencyButtonText: { color: "#fff", fontSize: 20, fontWeight: "bold" },

  // 按钮
  secondaryButton: {
    backgroundColor: "#007bff",
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 12,
  },
  secondaryButtonText: { color: "#fff", fontSize: 20, fontWeight: "bold" },
  importBtn: {
    backgroundColor: "#28a745",
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 12,
  },
  btnText: { color: "#fff", fontSize: 20, fontWeight: "bold" },
  buttonDisabled: { opacity: 0.6 },

  // AI推荐
  recommendCard: { alignItems: "center", marginRight: 26 },
  avatar: { width: 96, height: 96, borderRadius: 48 },
  avatarCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: "#007bff",
    justifyContent: "center",
    alignItems: "center",
  },
  avatarText: { color: "#fff", fontSize: 32, fontWeight: "bold" },
  recommendName: { marginTop: 8, fontSize: 20, fontWeight: "bold" },

  // 列表
  listCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    marginTop: 12,
  },
  emptyBox: { padding: 40, alignItems: "center" },
  tipText: { fontSize: 20, color: "#666" },

  contactItem: {
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },
  contactRow: { flexDirection: "row", alignItems: "center" },
  smallAvatar: { width: 60, height: 60, borderRadius: 30 },
  smallAvatarCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#007bff",
    justifyContent: "center",
    alignItems: "center",
  },
  smallAvatarText: { color: "#fff", fontSize: 24, fontWeight: "bold" },
  contactName: { fontSize: 20, fontWeight: "bold" },
  contactPhone: { fontSize: 20, color: "#666", marginTop: 4 },

  btnsRow: { flexDirection: "row", marginTop: 14, gap: 10 },
  actionBtn: {
    backgroundColor: "#007bff",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  actionBtnText: { color: "#fff", fontSize: 20, fontWeight: "bold" },

  // 弹窗
  modalOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalBox: {
    width: "90%",
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 30,
  },
  modalTitle: {
    fontSize: 28,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 20,
  },

  avatarUpload: { alignItems: "center", marginBottom: 20 },
  modalAvatar: { width: 100, height: 100, borderRadius: 50 },
  modalAvatarCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "#eee",
    justifyContent: "center",
    alignItems: "center",
  },
  modalAvatarText: { fontSize: 18, color: "#666" },
  avatarTip: { fontSize: 16, color: "#007bff", marginTop: 6 },

  input: {
    backgroundColor: "#f5f5f5",
    borderRadius: 12,
    padding: 16,
    fontSize: 20,
    marginBottom: 16,
  },

  checkRow: { flexDirection: "row", alignItems: "center", marginBottom: 20 },
  checkBox: {
    width: 28,
    height: 28,
    borderWidth: 2,
    borderColor: "#007bff",
    borderRadius: 6,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 10,
  },
  checkBoxChecked: { backgroundColor: "#007bff" },
  checkIcon: { color: "#fff", fontSize: 18 },
  checkLabel: { fontSize: 20 },

  modalBtns: { flexDirection: "row", gap: 16 },
  modalCancel: {
    flex: 1,
    backgroundColor: "#6c757d",
    padding: 18,
    borderRadius: 12,
    alignItems: "center",
  },
  importCancelBtn: {
    backgroundColor: "#6c757d",
    paddingVertical: 8,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: "center",
    width: "66%",
    alignSelf: "center",
  },
  modalSave: {
    flex: 1,
    backgroundColor: "#007bff",
    padding: 18,
    borderRadius: 12,
    alignItems: "center",
  },
  modalBtnText: { color: "#fff", fontSize: 20, fontWeight: "bold" },

  backButton: { flexDirection: "row", alignItems: "center" },
  backButtonText: { fontSize: 20, color: "#007AFF", marginLeft: 6 },
});
