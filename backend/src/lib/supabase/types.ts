// Kiểu dữ liệu dùng chung, khớp với schema trong supabase/migrations/0001_init.sql
//
// Lưu ý: các kiểu dữ liệu bảng dùng `type` (không dùng `interface`) vì
// @supabase/supabase-js kiểm tra chúng phải khớp cấu trúc Record<string, unknown>
// - interface không tự động thoả điều kiện này nên sẽ làm hỏng suy luận kiểu
// (Insert/Update sẽ bị suy ra thành `never`).

export type Role = "admin" | "staff";

export type BookingStatus =
  | "unconfirmed"
  | "checked_in"
  | "checked_out"
  | "cancelled";

export const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = {
  unconfirmed: "Chưa nhận phòng",
  checked_in: "Đã nhận phòng",
  checked_out: "Đã trả phòng",
  cancelled: "Đã huỷ",
};

export const BOOKING_STATUS_COLOR: Record<BookingStatus, string> = {
  unconfirmed: "bg-amber-100 text-amber-800 border-amber-300",
  checked_in: "bg-emerald-100 text-emerald-800 border-emerald-300",
  checked_out: "bg-slate-200 text-slate-700 border-slate-300",
  cancelled: "bg-red-100 text-red-700 border-red-300 line-through",
};

export type Workspace = {
  id: string;
  name: string;
  serve_breakfast: boolean;
  serve_dinner: boolean;
  created_at: string;
};

export type Profile = {
  workspace_id: string;
  id: string;
  full_name: string;
  role: Role;
  created_at: string;
};

export type RoomPriceRow = {
  nhan: string;
  thuong: number;
  cuoiTuan: number;
};

export type RoomType = {
  id: string;
  workspace_id: string;
  slug: string;
  ten: string;
  phu: string;
  img: string;
  alt: string;
  tien_ich: string[];
  rows: RoomPriceRow[];
  luu_tru: string;
  video: string[];
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type Unit = {
  workspace_id: string;
  id: string;
  name: string;
  sort_order: number;
  is_active: boolean;
  needs_cleaning: boolean;
  cleaning_updated_at: string | null;
  base_price: number;
  ical_url: string | null;
  room_type_id: string | null;
  created_at: string;
};

export type GuestSource = {
  workspace_id: string;
  id: string;
  name: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
};

export type Booking = {
  workspace_id: string;
  id: string;
  guest_name: string;
  phone: string | null;
  check_in: string; // yyyy-mm-dd
  check_out: string; // yyyy-mm-dd
  deposit: number;
  agreed_price: number;
  adults: number;
  children: number;
  total_guests: number;
  source_id: string | null;
  note: string | null;
  status: BookingStatus;
  created_by: string | null;
  updated_by: string | null;
  external_source: string | null;
  external_uid: string | null;
  created_at: string;
  updated_at: string;
};

export type BookingUnit = {
  workspace_id: string;
  booking_id: string;
  unit_id: string;
  check_in: string;
  check_out: string;
  status: BookingStatus;
};

export type BookingWithUnits = Booking & {
  unit_ids: string[];
};

export type TransactionType = "income" | "expense";

export type Transaction = {
  workspace_id: string;
  id: string;
  type: TransactionType;
  category: string;
  amount: number;
  occurred_on: string; // yyyy-mm-dd
  note: string | null;
  booking_id: string | null;
  created_by: string | null;
  created_at: string;
};

export type PurchaseItem = {
  name: string;
  quantity: number;
  unit: string;
  unit_price: number;
};

export type Purchase = {
  workspace_id: string;
  id: string;
  purchased_on: string; // yyyy-mm-dd
  category: string;
  items: PurchaseItem[];
  total: number;
  note: string | null;
  created_by: string | null;
  buyer_name: string | null;
  created_at: string;
  updated_at: string;
};

export type PushSubscriptionRow = {
  workspace_id: string;
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth_key: string;
  created_at: string;
};

export type OpsRoutine = {
  workspace_id: string;
  id: string;
  title: string;
  detail: string | null;
  due_time: string | null; // HH:MM
  assigned_to: string | null;
  weekdays: number[]; // 0 = Chủ nhật ... 6 = Thứ bảy
  is_active: boolean;
  created_at: string;
};

export type OpsTaskDone = {
  workspace_id: string;
  task_key: string;
  task_date: string; // yyyy-mm-dd
  done_by: string | null;
  done_at: string;
};

export type IntegrationBookingIdempotency = {
  workspace_id: string;
  idempotency_key: string;
  payload_hash: string;
  booking_id: string | null;
  created_at: string;
};

export type AuditLogEntry = {
  workspace_id: string;
  id: string;
  actor_id: string | null;
  booking_id: string | null;
  action: "update" | "delete";
  guest_name: string | null;
  detail: {
    before?: Partial<Booking>;
    after?: Partial<Booking>;
  } | null;
  created_at: string;
  actor_name?: string | null;
};

export type Database = {
  public: {
    Tables: {
      workspaces: {
        Row: Workspace & { invite_code: string; api_key: string };
        Insert: Partial<Workspace & { invite_code: string; api_key: string }>;
        Update: Partial<Workspace & { invite_code: string; api_key: string }>;
        Relationships: [];
      };
      profiles: {
        Row: Profile;
        Insert: Partial<Profile>;
        Update: Partial<Profile>;
        Relationships: [];
      };
      units: {
        Row: Unit;
        Insert: Partial<Unit>;
        Update: Partial<Unit>;
        Relationships: [];
      };
      room_types: {
        Row: RoomType;
        Insert: Partial<RoomType>;
        Update: Partial<RoomType>;
        Relationships: [];
      };
      guest_sources: {
        Row: GuestSource;
        Insert: Partial<GuestSource>;
        Update: Partial<GuestSource>;
        Relationships: [];
      };
      bookings: {
        Row: Booking;
        Insert: Partial<Booking>;
        Update: Partial<Booking>;
        Relationships: [];
      };
      booking_units: {
        Row: BookingUnit;
        Insert: Partial<BookingUnit>;
        Update: Partial<BookingUnit>;
        Relationships: [];
      };
      audit_log: {
        Row: AuditLogEntry;
        Insert: Partial<AuditLogEntry>;
        Update: Partial<AuditLogEntry>;
        Relationships: [];
      };
      push_subscriptions: {
        Row: PushSubscriptionRow;
        Insert: Partial<PushSubscriptionRow>;
        Update: Partial<PushSubscriptionRow>;
        Relationships: [];
      };
      transactions: {
        Row: Transaction;
        Insert: Partial<Transaction>;
        Update: Partial<Transaction>;
        Relationships: [];
      };
      purchases: {
        Row: Purchase;
        Insert: Partial<Purchase>;
        Update: Partial<Purchase>;
        Relationships: [];
      };
      ops_routines: {
        Row: OpsRoutine;
        Insert: Partial<OpsRoutine>;
        Update: Partial<OpsRoutine>;
        Relationships: [];
      };
      ops_task_done: {
        Row: OpsTaskDone;
        Insert: Partial<OpsTaskDone>;
        Update: Partial<OpsTaskDone>;
        Relationships: [];
      };
      app_secrets: {
        Row: { key: string; value: string; updated_at: string };
        Insert: { key: string; value: string; updated_at?: string };
        Update: { key?: string; value?: string; updated_at?: string };
        Relationships: [];
      };
      integration_booking_idempotency: {
        Row: IntegrationBookingIdempotency;
        Insert: Partial<IntegrationBookingIdempotency>;
        Update: Partial<IntegrationBookingIdempotency>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      create_integration_booking: {
        Args: {
          p_workspace_id: string;
          p_idempotency_key: string;
          p_payload_hash: string;
          p_guest_name: string;
          p_phone: string | null;
          p_check_in: string;
          p_check_out: string;
          p_deposit: number;
          p_agreed_price: number;
          p_adults: number;
          p_children: number;
          p_unit_ids: string[];
          p_note: string | null;
        };
        Returns: { booking_id: string; idempotent_replay: boolean }[];
      };
      create_workspace_for_user: {
        Args: { p_user_id: string; p_workspace_name: string; p_full_name: string };
        Returns: string;
      };
      join_workspace_by_code: {
        Args: { p_user_id: string; p_invite_code: string; p_full_name: string };
        Returns: string;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
