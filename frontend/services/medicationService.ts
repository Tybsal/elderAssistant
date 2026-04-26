import AsyncStorage from '@react-native-async-storage/async-storage';
import { Language } from '@/constants/i18n';
import { getApiUrl, getJsonHeaders } from '@/services/apiConfig';
import { getAuthToken } from '@/services/authService';

const API_BASE_URL = getApiUrl('/api/medication');

const STORAGE_KEY = '@medications';

const formatDate = (date: Date): string => date.toISOString().slice(0, 10);

const getDefaultEndDate = (): string => {
  const now = new Date();
  const future = new Date(now);
  future.setMonth(future.getMonth() + 6);
  return formatDate(future);
};

export interface Medication {
  id: string;
  name: string;
  expiryDate?: string; // YYYY-MM-DD
  dosagePerTime?: string; // 例如 "1片" 或 "5ml"
  timesPerDay?: number;
  totalCount?: number;
  remainingCount?: number;
  reminderTimes?: string[]; // ['08:00','20:00']
}

const mapBackendToMedication = (item: any): Medication => ({
  id: String(item.id),
  name: item.name,
  expiryDate: item.end_date || '',
  dosagePerTime: item.dosage || '',
  timesPerDay: parseInt(String(item.frequency || '1').replace(/\D/g, ''), 10) || 1,
  totalCount: item.stock ?? 0,
  remainingCount: item.stock ?? 0,
  reminderTimes: item.reminder_time ? [String(item.reminder_time)] : [],
});

const mapMedicationToBackend = (med: Medication) => {
  const timesPerDay = med.timesPerDay && med.timesPerDay > 0 ? med.timesPerDay : 1;
  const stockValue = typeof med.remainingCount === 'number'
    ? med.remainingCount
    : (med.totalCount ?? 0);
  const today = formatDate(new Date());
  const endDate = (med.expiryDate && med.expiryDate.trim()) ? med.expiryDate : getDefaultEndDate();
  const reminderTimes = (med.reminderTimes || []).filter(Boolean);
  // 后端 reminder_time 当前为固定 HH:MM 字段（长度5），这里只取第一个时间点。
  const primaryReminder = reminderTimes[0] || '08:00';
  return {
    name: med.name || '未命名药品',
    dosage: med.dosagePerTime || '1次',
    frequency: `${timesPerDay}次/天`,
    start_date: today,
    end_date: endDate,
    reminder_time: primaryReminder,
    stock: Math.max(0, Number.isFinite(stockValue) ? stockValue : 0),
    image_url: '',
  };
};

export const listMedications = async (): Promise<Medication[]> => {
  const token = await getAuthToken();
  if (token) {
    const response = await fetch(API_BASE_URL, {
      method: 'GET',
      headers: getJsonHeaders(token),
    });
    if (response.ok) {
      const data = await response.json();
      const mapped = (data || []).map(mapBackendToMedication);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(mapped));
      return mapped;
    }
  }

  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  return raw ? JSON.parse(raw) : [];
};

export const saveMedication = async (med: Medication): Promise<void> => {
  const token = await getAuthToken();
  if (token) {
    const isUpdate = !!med.id && /^\d+$/.test(String(med.id));
    const endpoint = isUpdate ? `${API_BASE_URL}/${med.id}` : API_BASE_URL;
    const method = isUpdate ? 'PUT' : 'POST';
    const response = await fetch(endpoint, {
      method,
      headers: getJsonHeaders(token),
      body: JSON.stringify(mapMedicationToBackend(med)),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.detail || data.message || '保存药品失败');
    }
    return;
  }

  const list = await listMedications();
  const idx = list.findIndex((m) => m.id === med.id);
  if (idx >= 0) {
    list[idx] = med;
  } else {
    list.push(med);
  }
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(list));
};

export const deleteMedication = async (id: string): Promise<void> => {
  const token = await getAuthToken();
  if (token && /^\d+$/.test(String(id))) {
    const response = await fetch(`${API_BASE_URL}/${id}`, {
      method: 'DELETE',
      headers: getJsonHeaders(token),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.detail || data.message || '删除药品失败');
    }
    return;
  }

  const list = await listMedications();
  const next = list.filter((m) => m.id !== id);
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
};

export const recordIntake = async (id: string): Promise<void> => {
  const token = await getAuthToken();
  if (token && /^\d+$/.test(String(id))) {
    const now = new Date().toISOString();
    const intakeResp = await fetch(`${API_BASE_URL}/intake`, {
      method: 'POST',
      headers: getJsonHeaders(token),
      body: JSON.stringify({ medication_id: Number(id), intake_time: now }),
    });
    if (!intakeResp.ok) {
      const data = await intakeResp.json().catch(() => ({}));
      throw new Error(data.detail || data.message || '记录服药失败');
    }

    // 同步减库存（后端当前不会自动减）
    const current = await listMedications();
    const med = current.find((m) => m.id === id);
    if (med) {
      const nextRemaining = typeof med.remainingCount === 'number'
        ? Math.max(0, med.remainingCount - 1)
        : 0;
      await saveMedication({ ...med, remainingCount: nextRemaining });
    }
    return;
  }

  const list = await listMedications();
  const med = list.find((m) => m.id === id);
  if (!med) return;
  if (typeof med.remainingCount === 'number' && med.remainingCount > 0) {
    med.remainingCount = Math.max(0, med.remainingCount - 1); // 简化：每次1单位，如需要复杂剂量可扩展
  }
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(list));
};

export const isLowStock = (med: Medication): boolean => {
  if (typeof med.totalCount !== 'number' || typeof med.remainingCount !== 'number') return false;
  if (med.totalCount <= 0) return false;
  const ratio = med.remainingCount / med.totalCount;
  return ratio <= 0.2 || med.remainingCount <= 5; // 阈值：20%或剩余<=5
};

/**
 * 使用 Qwen-Omni 识别药品信息（拍照存药）
 * 要求返回 JSON（容错解析）
 */
export const parseMedicationFromImage = async (
  base64Image: string,
  language: Language = 'zh'
): Promise<Partial<Medication>> => {
  try {
    const token = await getAuthToken();
    const response = await fetch(`${API_BASE_URL}/analyze-image`, {
      method: 'POST',
      headers: getJsonHeaders(token),
      body: JSON.stringify({
        image_base64: base64Image,
        language: language,
        dialect: 'standard'
      }),
    });

    if (!response.ok) {
      throw new Error(`API调用失败: ${response.status}`);
    }

    const data = await response.json();
    
    const partial: Partial<Medication> = {
      // 即使 success=false，也尽量使用后端返回字段做自动回填，降低手动录入成本
      name: data.name || '未知药品',
      expiryDate: data.expiryDate || '',
      dosagePerTime: data.dosagePerTime || '1次',
      timesPerDay: typeof data.timesPerDay === 'number' && data.timesPerDay > 0 ? data.timesPerDay : 1,
      totalCount: typeof data.totalCount === 'number' && data.totalCount >= 0 ? data.totalCount : 0,
      remainingCount: typeof data.totalCount === 'number' && data.totalCount >= 0 ? data.totalCount : 0
    };

    // 后端明确失败但有回填字段时，仍返回 partial；仅在完全无有效字段时才抛错
    if (!data.success && !data.name && !data.dosagePerTime && !data.timesPerDay) {
      throw new Error(data.message || '分析失败');
    }

    return partial;
  } catch (error) {
    console.error('药品识别失败:', error);
    throw new Error('识别结果解析失败，请重试或手动录入');
  }
};