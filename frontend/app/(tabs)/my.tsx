import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  Alert,
  Image,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  UserInfo,
  changePassword,
  getUserInfo,
  logout,
  removeAuthToken,
  updateUserNickname,
  USER_INFO_KEY,
} from "@/services/authService";

export default function MyScreen() {
  const router = useRouter();
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
  const [showEditNickname, setShowEditNickname] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [nickname, setNickname] = useState("");
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    loadUserInfo();
  }, []);

  const loadUserInfo = async () => {
    const info = await getUserInfo();
    setUserInfo(info);
    if (info?.nickname) {
      setNickname(info.nickname);
    }
  };

  const handleEditNickname = async () => {
    if (!nickname.trim()) {
      Alert.alert("提示", "请输入昵称");
      return;
    }
    setIsLoading(true);
    try {
      await updateUserNickname(nickname.trim());
      await loadUserInfo();
      setShowEditNickname(false);
      Alert.alert("提示", "昵称修改成功");
    } catch {
      Alert.alert("错误", "修改昵称失败");
    } finally {
      setIsLoading(false);
    }
  };

  const handleChangePassword = async () => {
    if (!oldPassword.trim()) {
      Alert.alert("提示", "请输入原密码");
      return;
    }
    if (!newPassword.trim()) {
      Alert.alert("提示", "请输入新密码");
      return;
    }
    if (!/^\d{6}$/.test(newPassword.trim())) {
      Alert.alert("提示", "新密码必须为6位数字");
      return;
    }
    if (newPassword.trim() !== confirmNewPassword.trim()) {
      Alert.alert("提示", "两次输入的新密码不一致");
      return;
    }
    if (oldPassword.trim() === newPassword.trim()) {
      Alert.alert("提示", "新密码不能与原密码相同");
      return;
    }

    setIsLoading(true);
    try {
      const response = await changePassword(
        userInfo!.phone,
        oldPassword.trim(),
        newPassword.trim()
      );
      if (response.success) {
        setShowChangePassword(false);
        setOldPassword("");
        setNewPassword("");
        setConfirmNewPassword("");
        Alert.alert("提示", "密码修改成功");
      } else {
        Alert.alert("修改失败", response.message);
      }
    } catch {
      Alert.alert("错误", "修改密码失败");
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = () => {
    const doLogout = async () => {
      try {
        await logout();
        router.replace("/auth/login");
      } catch (error) {
        console.error("Logout error:", error);
        // 即使出错也要清除本地存储并跳转
        await removeAuthToken();
        await AsyncStorage.removeItem(USER_INFO_KEY);
        router.replace("/auth/login");
      }
    };

    if (Platform.OS === "web") {
      const confirmed = window.confirm("确定要退出登录吗？");
      if (confirmed) {
        void doLogout();
      }
      return;
    }

    Alert.alert("退出登录", "确定要退出登录吗？", [
      { text: "取消", style: "cancel" },
      {
        text: "确定",
        style: "destructive",
        onPress: () => {
          void doLogout();
        },
      },
    ]);
  };

  const getAvatarText = () => {
    if (userInfo?.nickname) {
      return userInfo.nickname.slice(0, 1);
    }
    if (userInfo?.phone) {
      return userInfo.phone.slice(-2);
    }
    return "用户";
  };

  const handleGoLogin = () => {
    router.push("/auth/login");
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.profileHeader}>
        <View style={styles.avatarContainer}>
          {userInfo?.avatar ? (
            <Image source={{ uri: userInfo.avatar }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Text style={styles.avatarText}>{getAvatarText()}</Text>
            </View>
          )}
        </View>
        <Text style={styles.nickname}>
          {userInfo?.nickname || `用户${userInfo?.phone?.slice(-4) || ""}`}
        </Text>
        <Text style={styles.phone}>{userInfo?.phone || "未登录"}</Text>
      </View>

      {!userInfo ? (
        <View style={styles.loginPromptContainer}>
          <Text style={styles.loginPromptText}>当前未登录，请先登录后使用完整功能</Text>
          <TouchableOpacity style={styles.loginButton} onPress={handleGoLogin}>
            <Text style={styles.loginButtonText}>去登录</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.menuContainer}>
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => {
              setNickname(userInfo?.nickname || "");
              setShowEditNickname(true);
            }}
          >
            <Text style={styles.menuItemText}>修改昵称</Text>
            <Text style={styles.menuItemArrow}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => setShowChangePassword(true)}
          >
            <Text style={styles.menuItemText}>修改密码</Text>
            <Text style={styles.menuItemArrow}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={handleLogout}>
            <Text style={styles.menuItemTextDanger}>退出登录</Text>
            <Text style={styles.menuItemArrow}>›</Text>
          </TouchableOpacity>
        </View>
      )}

      <Modal
        visible={showEditNickname}
        transparent
        animationType="fade"
        onRequestClose={() => setShowEditNickname(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>修改昵称</Text>
            <TextInput
              style={styles.modalInput}
              value={nickname}
              onChangeText={setNickname}
              placeholder="请输入昵称"
              placeholderTextColor="#999"
              maxLength={20}
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => {
                  setShowEditNickname(false);
                  setNickname(userInfo?.nickname || "");
                }}
              >
                <Text style={styles.modalCancelButtonText}>取消</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.modalConfirmButton,
                  isLoading && styles.disabledButton,
                ]}
                onPress={handleEditNickname}
                disabled={isLoading}
              >
                <Text style={styles.modalConfirmButtonText}>
                  {isLoading ? "保存中..." : "保存"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={showChangePassword}
        transparent
        animationType="fade"
        onRequestClose={() => setShowChangePassword(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>修改密码</Text>
            <TextInput
              style={styles.modalInput}
              value={oldPassword}
              onChangeText={setOldPassword}
              placeholder="请输入原密码"
              placeholderTextColor="#999"
              keyboardType="number-pad"
              maxLength={6}
              secureTextEntry
            />
            <TextInput
              style={styles.modalInput}
              value={newPassword}
              onChangeText={setNewPassword}
              placeholder="请输入新密码（6位数字）"
              placeholderTextColor="#999"
              keyboardType="number-pad"
              maxLength={6}
              secureTextEntry
            />
            <TextInput
              style={styles.modalInput}
              value={confirmNewPassword}
              onChangeText={setConfirmNewPassword}
              placeholder="请再次输入新密码"
              placeholderTextColor="#999"
              keyboardType="number-pad"
              maxLength={6}
              secureTextEntry
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => {
                  setShowChangePassword(false);
                  setOldPassword("");
                  setNewPassword("");
                  setConfirmNewPassword("");
                }}
              >
                <Text style={styles.modalCancelButtonText}>取消</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.modalConfirmButton,
                  isLoading && styles.disabledButton,
                ]}
                onPress={handleChangePassword}
                disabled={isLoading}
              >
                <Text style={styles.modalConfirmButtonText}>
                  {isLoading ? "保存中..." : "保存"}
                </Text>
              </TouchableOpacity>
            </View>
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
  },
  profileHeader: {
    alignItems: "center",
    paddingVertical: 40,
    backgroundColor: "white",
    marginBottom: 20,
  },
  avatarContainer: {
    marginBottom: 15,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
  },
  avatarPlaceholder: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "#007AFF",
    justifyContent: "center",
    alignItems: "center",
  },
  avatarText: {
    fontSize: 36,
    fontWeight: "bold",
    color: "white",
  },
  nickname: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#2c3e50",
    marginBottom: 5,
  },
  phone: {
    fontSize: 16,
    color: "#666",
  },
  menuContainer: {
    backgroundColor: "white",
  },
  loginPromptContainer: {
    backgroundColor: "white",
    marginHorizontal: 16,
    borderRadius: 12,
    padding: 20,
    alignItems: "center",
    gap: 14,
  },
  loginPromptText: {
    fontSize: 16,
    color: "#666",
  },
  loginButton: {
    backgroundColor: "#007AFF",
    paddingVertical: 12,
    paddingHorizontal: 28,
    borderRadius: 10,
  },
  loginButtonText: {
    color: "white",
    fontSize: 18,
    fontWeight: "600",
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 18,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  menuItemText: {
    fontSize: 18,
    color: "#2c3e50",
  },
  menuItemTextDanger: {
    fontSize: 18,
    color: "#ff3b30",
  },
  menuItemArrow: {
    fontSize: 24,
    color: "#ccc",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    width: Platform.OS === "ios" ? 320 : 300,
    backgroundColor: "white",
    borderRadius: 16,
    padding: 25,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#2c3e50",
    textAlign: "center",
    marginBottom: 25,
  },
  modalInput: {
    backgroundColor: "#f8f9fa",
    borderWidth: 2,
    borderColor: "#e1e8ed",
    borderRadius: 12,
    padding: 15,
    fontSize: 16,
    color: "#2c3e50",
    marginBottom: 15,
  },
  modalButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 10,
    gap: 15,
  },
  modalCancelButton: {
    flex: 1,
    backgroundColor: "#f0f0f0",
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: "center",
  },
  modalCancelButtonText: {
    fontSize: 18,
    color: "#666",
    fontWeight: "600",
  },
  modalConfirmButton: {
    flex: 1,
    backgroundColor: "#007AFF",
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: "center",
  },
  modalConfirmButtonText: {
    fontSize: 18,
    color: "white",
    fontWeight: "600",
  },
  disabledButton: {
    backgroundColor: "#ccc",
  },
});
