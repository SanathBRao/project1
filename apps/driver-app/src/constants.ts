// Design tokens — matches the Traffic AI Dashboard color system
export const Colors = {
  bg: '#0F172A',
  card: '#1E293B',
  cardHover: '#243447',
  border: '#334155',
  green: '#22C55E',
  greenDim: '#15803D',
  red: '#EF4444',
  redDim: '#991B1B',
  blue: '#3B82F6',
  orange: '#F59E0B',
  white: '#F8FAFC',
  muted: '#94A3B8',
  mutedLight: '#CBD5E1',
  overlay: 'rgba(15, 23, 42, 0.85)',
};

export const API_BASE_URL = 'http://10.0.2.2:8000'; // Android emulator → localhost
export const WS_BASE_URL = 'ws://10.0.2.2:8000';

export const MissionStatus = {
  PENDING: 'pending',
  ACCEPTED: 'accepted',
  EN_ROUTE: 'en_route',
  ARRIVED: 'arrived',
  COMPLETE: 'complete',
  CANCELLED: 'cancelled',
} as const;

export const DriverStatus = {
  AVAILABLE: 'available',
  ON_MISSION: 'on_mission',
  OFF_DUTY: 'off_duty',
} as const;
