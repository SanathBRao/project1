import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

export interface AuthUser {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: string;
  ambulanceId?: string;
  ambulanceCode?: string;
  driverCode?: string;
}

export interface Mission {
  id: string;
  mission_code: string;
  status: string;
  priority: string;
  patient_condition: string | null;
  pickup_lat: number | null;
  pickup_lng: number | null;
  pickup_address: string | null;
  hospital_id: string | null;
  junction_sequence?: string[];
  dispatched_at: string;
  accepted_at?: string | null;
}

interface AuthState {
  token: string | null;
  user: AuthUser | null;
  isLoading: boolean;
  setAuth: (token: string, user: AuthUser) => Promise<void>;
  clearAuth: () => Promise<void>;
  loadFromStorage: () => Promise<void>;
}

interface MissionState {
  activeMission: Mission | null;
  setActiveMission: (m: Mission | null) => void;
}

interface AppState extends AuthState, MissionState {}

export const useAppStore = create<AppState>((set) => ({
  // ── Auth ───────────────────────────────────────────────────────
  token: null,
  user: null,
  isLoading: true,

  setAuth: async (token, user) => {
    await SecureStore.setItemAsync('stms_token', token);
    await SecureStore.setItemAsync('stms_user', JSON.stringify(user));
    set({ token, user, isLoading: false });
  },

  clearAuth: async () => {
    await SecureStore.deleteItemAsync('stms_token');
    await SecureStore.deleteItemAsync('stms_user');
    set({ token: null, user: null, isLoading: false });
  },

  loadFromStorage: async () => {
    try {
      const token = await SecureStore.getItemAsync('stms_token');
      const userRaw = await SecureStore.getItemAsync('stms_user');
      if (token && userRaw) {
        set({ token, user: JSON.parse(userRaw), isLoading: false });
      } else {
        set({ isLoading: false });
      }
    } catch {
      set({ isLoading: false });
    }
  },

  // ── Mission ────────────────────────────────────────────────────
  activeMission: null,
  setActiveMission: (activeMission) => set({ activeMission }),
}));
