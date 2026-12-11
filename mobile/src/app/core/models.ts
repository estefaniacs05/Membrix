export type Role = 'owner' | 'client';

export interface User {
  id: number;
  name: string;
  email: string;
  phone?: string;
  role: Role;
  points: number;
  tenant_id: number;
}

export interface Tenant {
  id: number;
  name: string;
  slug: string;
  category?: string;
  description?: string;
  logo_url?: string | null;
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  phone?: string;
  email?: string;
  address?: string;
  auto_confirm?: number | boolean;
  services_count?: number;
}

export interface Service {
  id: number;
  name: string;
  description?: string;
  duration_min: number;
  price: number;
  final_price?: number;
  points_reward?: number;
  icon?: string;
  staff_count?: number;
}

export interface Staff {
  id: number;
  name: string;
  specialty?: string;
  email?: string;
  phone?: string;
  color?: string;
  service_ids?: number[];
  today_count?: number;
}

export interface Plan {
  id: number;
  name: string;
  description?: string;
  price: number;
  duration_days: number;
  visits_included: number | null;
  discount_percent: number;
  points_multiplier?: number;
  benefits?: string;
  color?: string;
  active_members?: number;
}

export type AppointmentStatus = 'pending' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';

export interface Appointment {
  id: number;
  user_id: number;
  service_id: number;
  staff_id: number | null;
  start_at: string;
  end_at: string;
  status: AppointmentStatus;
  price: number;
  notes?: string;
  service_name: string;
  duration_min?: number;
  icon?: string;
  staff_name?: string;
  staff_color?: string;
  client_name?: string;
  client_phone?: string;
}

export interface Membership {
  id: number;
  user_id: number;
  plan_id: number;
  start_date: string;
  end_date: string;
  visits_used: number;
  status: 'active' | 'scheduled' | 'expired' | 'cancelled';
  plan_name: string;
  plan_color?: string;
  visits_included?: number | null;
  discount_percent?: number;
  points_multiplier?: number;
  benefits?: string;
  days_left?: number;
  duration_days?: number;
  client_name?: string;
}

export interface AppNotification {
  id: number;
  type: 'confirmation' | 'reminder' | 'promotion' | 'membership' | 'system';
  title: string;
  body: string;
  read_at: string | null;
  created_at: string;
}

export interface Session {
  ok: boolean;
  token: string;
  user: User;
  tenant: Tenant;
}

export const STATUS_LABEL: Record<string, string> = {
  pending: 'Pendiente',
  confirmed: 'Confirmada',
  in_progress: 'En atención',
  completed: 'Completada',
  cancelled: 'Cancelada',
  no_show: 'No asistió',
  active: 'Activa',
  scheduled: 'Programada',
  expired: 'Vencida'
};

export const SERVICE_ICONS = [
  'barbell-outline', 'bicycle-outline', 'body-outline', 'fitness-outline', 'heart-outline', 'nutrition-outline',
  'walk-outline', 'water-outline', 'leaf-outline', 'sparkles-outline', 'cut-outline', 'medkit-outline',
  'flower-outline', 'flame-outline', 'trophy-outline', 'paw-outline'
];
