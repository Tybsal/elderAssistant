import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApiUrl, getJsonHeaders } from '@/services/apiConfig';

export const AUTH_TOKEN_KEY = '@auth_token';
export const USER_INFO_KEY = '@user_info';
export const USER_PHONE_KEY = '@user_phone';

const API_BASE_URL = getApiUrl('/api/auth');

export interface UserInfo {
  id?: number;
  phone: string;
  nickname?: string;
  avatar?: string;
  hasPassword: boolean;
}

export interface AuthResponse {
  success: boolean;
  message: string;
  token?: string;
  user_info?: UserInfo;
}

export interface SendCodeResponse {
  success: boolean;
  message: string;
  code?: string;
}

const getHeaders = async () => {
  const token = await getAuthToken();
  return getJsonHeaders(token);
};

export const sendVerificationCode = async (
  phone: string,
  type: 'login' | 'register' | 'changePassword' = 'register'
): Promise<SendCodeResponse> => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(`${API_BASE_URL}/send-code`, {
      method: 'POST',
      headers: getJsonHeaders(),
      body: JSON.stringify({ phone, type }),
      signal: controller.signal,
    });

    const data = await response.json().catch(() => ({} as any));

    if (!response.ok) {
      return {
        success: false,
        message: data.detail || data.message || '发送验证码失败，请稍后重试',
      };
    }

    if (data.success) {
      return { success: true, message: data.message, code: data.code };
    } else {
      return { success: false, message: data.detail || data.message || '发送验证码失败' };
    }
  } catch (error) {
    console.error('Send code error:', error);
    if (error instanceof Error && error.name === 'AbortError') {
      return { success: false, message: '请求超时，请检查网络后重试' };
    }
    return { success: false, message: '网络错误，请稍后再试' };
  } finally {
    clearTimeout(timeoutId);
  }
};

export const verifyCode = async (
  phone: string,
  code: string
): Promise<{ success: boolean; message: string }> => {
  try {
    const response = await fetch(`${API_BASE_URL}/verify-code`, {
      method: 'POST',
      headers: getJsonHeaders(),
      body: JSON.stringify({ phone, code }),
    });

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Verify code error:', error);
    return { success: false, message: '网络错误，请稍后再试' };
  }
};

export const register = async (
  phone: string,
  code: string,
  password: string
): Promise<AuthResponse> => {
  try {
    const response = await fetch(`${API_BASE_URL}/register`, {
      method: 'POST',
      headers: getJsonHeaders(),
      body: JSON.stringify({ phone, code, password }),
    });

    const data = await response.json();

    if (data.success) {
      // 按产品流程：注册成功后仍需回登录页手动登录，因此清理任何可能残留的登录态。
      await AsyncStorage.removeItem(AUTH_TOKEN_KEY);
      await AsyncStorage.removeItem(USER_INFO_KEY);
      await AsyncStorage.removeItem(USER_PHONE_KEY);
      return {
        success: true,
        message: data.message,
      };
    } else {
      return { success: false, message: data.detail || data.message };
    }
  } catch (error) {
    console.error('Register error:', error);
    return { success: false, message: '网络错误，请稍后再试' };
  }
};

export const login = async (
  phone: string,
  password: string
): Promise<AuthResponse> => {
  try {
    const response = await fetch(`${API_BASE_URL}/login`, {
      method: 'POST',
      headers: getJsonHeaders(),
      body: JSON.stringify({ phone, password }),
    });

    const data = await response.json().catch(() => ({} as any));

    if (!response.ok) {
      const detail = data.detail || data.message || '';
      if (detail.includes('用户不存在')) {
        return { success: false, message: '用户尚未注册，请先注册。' };
      }
      if (detail.includes('密码错误')) {
        return { success: false, message: '密码错误，请重新输入。' };
      }
      return { success: false, message: detail || '登录失败，请重试' };
    }

    if (data.success) {
      if (data.token) {
        await saveAuthToken(data.token);
      }
      if (data.user_info) {
        await saveUserInfo(data.user_info);
      }
      return {
        success: true,
        message: data.message,
        token: data.token,
        user_info: data.user_info,
      };
    } else {
      return { success: false, message: data.detail || data.message };
    }
  } catch (error) {
    console.error('Login error:', error);
    return { success: false, message: '网络错误，请稍后再试' };
  }
};

export const changePassword = async (
  phone: string,
  oldPassword: string,
  newPassword: string
): Promise<{ success: boolean; message: string }> => {
  try {
    const headers = await getHeaders();
    const response = await fetch(`${API_BASE_URL}/change-password`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        phone,
        old_password: oldPassword,
        new_password: newPassword,
      }),
    });

    const data = await response.json();

    if (data.success) {
      return { success: true, message: data.message };
    } else {
      return { success: false, message: data.detail || data.message };
    }
  } catch (error) {
    console.error('Change password error:', error);
    return { success: false, message: '网络错误，请稍后再试' };
  }
};

export const getUserInfo = async (): Promise<UserInfo | null> => {
  try {
    const token = await getAuthToken();
    if (!token) {
      return null;
    }

    const headers = getJsonHeaders(token);
    const response = await fetch(`${API_BASE_URL}/user-info`, {
      method: 'GET',
      headers,
    });

    if (response.ok) {
      const data = await response.json();
      return data;
    }

    // token 失效时清理本地登录态，避免后续重复 401
    if (response.status === 401) {
      await AsyncStorage.removeItem(AUTH_TOKEN_KEY);
      await AsyncStorage.removeItem(USER_INFO_KEY);
      await AsyncStorage.removeItem(USER_PHONE_KEY);
    }

    return null;
  } catch (error) {
    console.error('Get user info error:', error);
    return null;
  }
};

export const saveUserInfo = async (userInfo: UserInfo): Promise<void> => {
  try {
    await AsyncStorage.setItem(USER_INFO_KEY, JSON.stringify(userInfo));
    await AsyncStorage.setItem(USER_PHONE_KEY, userInfo.phone);
  } catch (error) {
    console.error('Error saving user info:', error);
  }
};

export const getAuthToken = async (): Promise<string | null> => {
  try {
    return await AsyncStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
};

export const saveAuthToken = async (token: string): Promise<void> => {
  try {
    await AsyncStorage.setItem(AUTH_TOKEN_KEY, token);
  } catch (error) {
    console.error('Error saving auth token:', error);
  }
};

export const removeAuthToken = async (): Promise<void> => {
  try {
    await AsyncStorage.removeItem(AUTH_TOKEN_KEY);
  } catch (error) {
    console.error('Error removing auth token:', error);
  }
};

export const logout = async (): Promise<void> => {
  try {
    const headers = await getHeaders();
    await fetch(`${API_BASE_URL}/logout`, {
      method: 'POST',
      headers,
    });
  } catch (error) {
    console.error('Logout error:', error);
  } finally {
    await AsyncStorage.removeItem(AUTH_TOKEN_KEY);
    await AsyncStorage.removeItem(USER_INFO_KEY);
  }
};

export const isLoggedIn = async (): Promise<boolean> => {
  const token = await getAuthToken();
  return token !== null;
};

export const updateUserNickname = async (nickname: string): Promise<void> => {
  try {
    const headers = await getHeaders();
    const response = await fetch(`${API_BASE_URL}/nickname`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ nickname }),
    });

    if (response.ok) {
      const data = await response.json();
      await AsyncStorage.setItem(USER_INFO_KEY, JSON.stringify(data));
    }
  } catch (error) {
    console.error('Error updating nickname:', error);
    throw error;
  }
};
