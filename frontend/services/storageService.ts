import { Language } from '@/constants/i18n';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApiUrl, getJsonHeaders } from '@/services/apiConfig';
import { getAuthToken } from '@/services/authService';

// 定义联系人接口
export interface Contact {
  id: string;
  name: string;
  phone: string;
  isPrimary?: boolean;
  avatar?: string;
}

const API_KEY_STORAGE_KEY = '@qwen_omni_api_key';
const LANGUAGE_STORAGE_KEY = '@app_language';
const CONTACTS_STORAGE_KEY = '@app_contacts';
const CONTACTS_API_BASE = getApiUrl('/api/contacts');
const DEFAULT_LANGUAGE: Language = 'zh';

/**
 * 保存API密钥到本地存储
 * @param key API密钥
 */
export const saveApiKey = async (key: string): Promise<void> => {
  try {
    await AsyncStorage.setItem(API_KEY_STORAGE_KEY, key);
    console.log('API Key saved successfully');
  } catch (error) {
    console.error('Error saving API Key:', error);
    throw new Error('保存API密钥失败');
  }
};

/**
 * 从本地存储获取API密钥
 * @returns API密钥或null
 */
export const getApiKey = async (): Promise<string | null> => {
  try {
    const key = await AsyncStorage.getItem(API_KEY_STORAGE_KEY);
    return key;
  } catch (error) {
    console.error('Error getting API Key:', error);
    return null;
  }
};

/**
 * 删除本地存储的API密钥
 */
export const removeApiKey = async (): Promise<void> => {
  try {
    await AsyncStorage.removeItem(API_KEY_STORAGE_KEY);
    console.log('API Key removed successfully');
  } catch (error) {
    console.error('Error removing API Key:', error);
    throw new Error('删除API密钥失败');
  }
};

/**
 * 获取用户选择的语言
 * @returns 用户语言设置或默认语言
 */
export const getLanguage = async (): Promise<Language> => {
  try {
    const savedLanguage = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (savedLanguage === 'en' || savedLanguage === 'zh') {
      return savedLanguage as Language;
    }
    return DEFAULT_LANGUAGE;
  } catch (error) {
    console.error('Error getting language:', error);
    return DEFAULT_LANGUAGE;
  }
};

/**
 * 保存用户选择的语言
 * @param language 用户选择的语言
 */
export const setLanguage = async (language: Language): Promise<void> => {
  try {
    await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch (error) {
    console.error('Error saving language:', error);
    throw new Error('保存语言设置失败');
  }
};

/**
 * 获取所有联系人
 * @returns 联系人列表
 */
export const getContacts = async (): Promise<Contact[]> => {
  try {
    const token = await getAuthToken();
    if (token) {
      const response = await fetch(CONTACTS_API_BASE, {
        method: 'GET',
        headers: getJsonHeaders(token),
      });
      if (response.ok) {
        const data = await response.json();
        return (data || []).map((item: any) => ({
          id: String(item.id),
          name: item.name,
          phone: item.phone,
          isPrimary: item.is_primary,
          avatar: item.avatar || '',
        })) as Contact[];
      }
    }

    // 未登录时回退本地缓存，避免页面报错
    const contactsJson = await AsyncStorage.getItem(CONTACTS_STORAGE_KEY);
    return contactsJson ? (JSON.parse(contactsJson) as Contact[]) : [];
  } catch (error) {
    console.error('Error getting contacts:', error);
    return [];
  }
};

/**
 * 保存联系人列表
 * @param contacts 联系人列表
 */
export const saveContacts = async (contacts: Contact[]): Promise<void> => {
  try {
    await AsyncStorage.setItem(CONTACTS_STORAGE_KEY, JSON.stringify(contacts));
  } catch (error) {
    console.error('Error saving contacts:', error);
    throw new Error('保存联系人失败');
  }
};

/**
 * 添加联系人
 * @param contact 联系人信息
 */
export const addContact = async (contact: Contact): Promise<void> => {
  try {
    const token = await getAuthToken();
    if (!token) {
      throw new Error('请先登录后再添加联系人');
    }
    const response = await fetch(CONTACTS_API_BASE, {
      method: 'POST',
      headers: getJsonHeaders(token),
      body: JSON.stringify({
        name: contact.name,
        phone: contact.phone,
        is_primary: !!contact.isPrimary,
        avatar: contact.avatar || '',
      }),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.detail || data.message || '添加联系人失败');
    }
  } catch (error) {
    console.error('Error adding contact:', error);
    throw error instanceof Error ? error : new Error('添加联系人失败');
  }
};

/**
 * 更新联系人
 * @param contact 联系人信息
 */
export const updateContact = async (contact: Contact): Promise<void> => {
  try {
    const token = await getAuthToken();
    if (!token) {
      throw new Error('请先登录后再更新联系人');
    }
    const response = await fetch(`${CONTACTS_API_BASE}/${contact.id}`, {
      method: 'PUT',
      headers: getJsonHeaders(token),
      body: JSON.stringify({
        name: contact.name,
        phone: contact.phone,
        is_primary: !!contact.isPrimary,
        avatar: contact.avatar || '',
      }),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.detail || data.message || '更新联系人失败');
    }
  } catch (error) {
    console.error('Error updating contact:', error);
    throw error instanceof Error ? error : new Error('更新联系人失败');
  }
};

/**
 * 删除联系人
 * @param contactId 联系人ID
 */
export const deleteContact = async (contactId: string): Promise<void> => {
  try {
    const token = await getAuthToken();
    if (!token) {
      throw new Error('请先登录后再删除联系人');
    }
    const response = await fetch(`${CONTACTS_API_BASE}/${contactId}`, {
      method: 'DELETE',
      headers: getJsonHeaders(token),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.detail || data.message || '删除联系人失败');
    }
  } catch (error) {
    console.error('Error deleting contact:', error);
    throw error instanceof Error ? error : new Error('删除联系人失败');
  }
};

/**
 * 获取主要联系人
 * @returns 主要联系人或null
 */
export const getPrimaryContact = async (): Promise<Contact | null> => {
  try {
    const token = await getAuthToken();
    if (!token) {
      const contacts = await getContacts();
      return contacts.find(c => c.isPrimary) || null;
    }
    const response = await fetch(`${CONTACTS_API_BASE}/primary`, {
      method: 'GET',
      headers: getJsonHeaders(token),
    });
    if (!response.ok) return null;
    const data = await response.json();
    if (!data) return null;
    return {
      id: String(data.id),
      name: data.name,
      phone: data.phone,
      isPrimary: data.is_primary,
      avatar: data.avatar || '',
    };
  } catch (error) {
    console.error('Error getting primary contact:', error);
    return null;
  }
};