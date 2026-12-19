export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      announcements: {
        Row: {
          body: string
          created_at: string
          created_by: string | null
          id: string
          push_sent_at: string | null
          push_sent_count: number | null
          send_push: boolean
          shop_id: string
          target_card_types: Database["public"]["Enums"]["card_type"][] | null
          title: string
          type: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          created_by?: string | null
          id?: string
          push_sent_at?: string | null
          push_sent_count?: number | null
          send_push?: boolean
          shop_id: string
          target_card_types?: Database["public"]["Enums"]["card_type"][] | null
          title: string
          type?: string
        }
        Update: {
          body?: string
          created_at?: string
          created_by?: string | null
          id?: string
          push_sent_at?: string | null
          push_sent_count?: number | null
          send_push?: boolean
          shop_id?: string
          target_card_types?: Database["public"]["Enums"]["card_type"][] | null
          title?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcements_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      banners: {
        Row: {
          created_at: string
          ends_at: string | null
          id: string
          image_url: string
          is_active: boolean
          link_text: string | null
          shop_id: string
          starts_at: string
          title: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_at?: string | null
          id?: string
          image_url: string
          is_active?: boolean
          link_text?: string | null
          shop_id: string
          starts_at?: string
          title?: string | null
        }
        Update: {
          created_at?: string
          ends_at?: string | null
          id?: string
          image_url?: string
          is_active?: boolean
          link_text?: string | null
          shop_id?: string
          starts_at?: string
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "banners_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      entitlements: {
        Row: {
          card_type: Database["public"]["Enums"]["card_type"]
          id: string
          item_id: string
          notes: string | null
          price_text: string | null
          quantity_text: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          card_type: Database["public"]["Enums"]["card_type"]
          id?: string
          item_id: string
          notes?: string | null
          price_text?: string | null
          quantity_text?: string | null
          updated_at?: string
        }
        Update: {
          card_type?: Database["public"]["Enums"]["card_type"]
          id?: string
          item_id?: string
          notes?: string | null
          price_text?: string | null
          quantity_text?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "entitlements_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
        ]
      }
      items: {
        Row: {
          created_at: string
          default_unit: string
          id: string
          is_active: boolean
          is_special: boolean
          keywords: string[]
          name_en: string
          name_ml: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          default_unit?: string
          id?: string
          is_active?: boolean
          is_special?: boolean
          keywords?: string[]
          name_en: string
          name_ml: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          default_unit?: string
          id?: string
          is_active?: boolean
          is_special?: boolean
          keywords?: string[]
          name_en?: string
          name_ml?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          card_type: Database["public"]["Enums"]["card_type"] | null
          created_at: string
          district: string | null
          email: string | null
          full_name: string | null
          id: string
          lat: number | null
          lng: number | null
          notifications_seen_at: string
          onboarded: boolean
          phone: string | null
          place: string | null
          preferred_language: string
          role: Database["public"]["Enums"]["user_role"]
          selected_shop_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          card_type?: Database["public"]["Enums"]["card_type"] | null
          created_at?: string
          district?: string | null
          email?: string | null
          full_name?: string | null
          id: string
          lat?: number | null
          lng?: number | null
          notifications_seen_at?: string
          onboarded?: boolean
          phone?: string | null
          place?: string | null
          preferred_language?: string
          role?: Database["public"]["Enums"]["user_role"]
          selected_shop_id?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          card_type?: Database["public"]["Enums"]["card_type"] | null
          created_at?: string
          district?: string | null
          email?: string | null
          full_name?: string | null
          id?: string
          lat?: number | null
          lng?: number | null
          notifications_seen_at?: string
          onboarded?: boolean
          phone?: string | null
          place?: string | null
          preferred_language?: string
          role?: Database["public"]["Enums"]["user_role"]
          selected_shop_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_selected_shop_id_fkey"
            columns: ["selected_shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_agent?: string | null
          user_id?: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          comment: string | null
          created_at: string
          id: string
          is_hidden: boolean
          rating: number
          shop_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          id?: string
          is_hidden?: boolean
          rating: number
          shop_id: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          id?: string
          is_hidden?: boolean
          rating?: number
          shop_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_appeals: {
        Row: {
          admin_reply: string | null
          closed_at: string | null
          closed_by: string | null
          created_at: string
          id: string
          message: string
          owner_id: string
          shop_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          admin_reply?: string | null
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          id?: string
          message: string
          owner_id: string
          shop_id: string
          status?: string
        }
        Update: {
          admin_reply?: string | null
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          id?: string
          message?: string
          owner_id?: string
          shop_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "shop_appeals_closed_by_fkey"
            columns: ["closed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shop_appeals_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shop_appeals_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_complaints: {
        Row: {
          created_at: string
          id: string
          message: string
          shop_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          shop_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          shop_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shop_complaints_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shop_complaints_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_entitlements: {
        Row: {
          card_type: Database["public"]["Enums"]["card_type"]
          id: string
          item_id: string
          price_text: string | null
          quantity_text: string | null
          shop_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          card_type: Database["public"]["Enums"]["card_type"]
          id?: string
          item_id: string
          price_text?: string | null
          quantity_text?: string | null
          shop_id: string
          updated_at?: string
        }
        Update: {
          card_type?: Database["public"]["Enums"]["card_type"]
          id?: string
          item_id?: string
          price_text?: string | null
          quantity_text?: string | null
          shop_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shop_entitlements_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shop_entitlements_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_holidays: {
        Row: {
          closing_time: string | null
          created_at: string
          date: string
          id: string
          kind: string
          opening_time: string | null
          reason: string | null
          shop_id: string
        }
        ComputedFields: never
        Insert: {
          closing_time?: string | null
          created_at?: string
          date: string
          id?: string
          kind?: string
          opening_time?: string | null
          reason?: string | null
          shop_id: string
        }
        Update: {
          closing_time?: string | null
          created_at?: string
          date?: string
          id?: string
          kind?: string
          opening_time?: string | null
          reason?: string | null
          shop_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shop_holidays_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      shops: {
        Row: {
          address: string | null
          approved_at: string | null
          approved_by: string | null
          ard_number: string
          closing_time: string
          complaint_book_available: boolean
          created_at: string
          district: string
          dso_phone: string | null
          id: string
          inspector_phone: string | null
          lat: number
          lng: number
          lunch_break_end: string | null
          lunch_break_start: string | null
          mobile: string
          opening_time: string
          owner_id: string
          owner_name: string
          phone: string | null
          photo_url: string | null
          pincode: string | null
          place: string
          rejection_reason: string | null
          shop_name: string
          special_distribution_note: string | null
          status: Database["public"]["Enums"]["shop_status"]
          suspension_reason: string | null
          taluk: string | null
          tso_phone: string | null
          updated_at: string
          weekly_off: number[]
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          approved_at?: string | null
          approved_by?: string | null
          ard_number: string
          closing_time: string
          complaint_book_available?: boolean
          created_at?: string
          district: string
          dso_phone?: string | null
          id?: string
          inspector_phone?: string | null
          lat: number
          lng: number
          lunch_break_end?: string | null
          lunch_break_start?: string | null
          mobile: string
          opening_time: string
          owner_id: string
          owner_name: string
          phone?: string | null
          photo_url?: string | null
          pincode?: string | null
          place: string
          rejection_reason?: string | null
          shop_name: string
          special_distribution_note?: string | null
          status?: Database["public"]["Enums"]["shop_status"]
          suspension_reason?: string | null
          taluk?: string | null
          tso_phone?: string | null
          updated_at?: string
          weekly_off?: number[]
        }
        Update: {
          address?: string | null
          approved_at?: string | null
          approved_by?: string | null
          ard_number?: string
          closing_time?: string
          complaint_book_available?: boolean
          created_at?: string
          district?: string
          dso_phone?: string | null
          id?: string
          inspector_phone?: string | null
          lat?: number
          lng?: number
          lunch_break_end?: string | null
          lunch_break_start?: string | null
          mobile?: string
          opening_time?: string
          owner_id?: string
          owner_name?: string
          phone?: string | null
          photo_url?: string | null
          pincode?: string | null
          place?: string
          rejection_reason?: string | null
          shop_name?: string
          special_distribution_note?: string | null
          status?: Database["public"]["Enums"]["shop_status"]
          suspension_reason?: string | null
          taluk?: string | null
          tso_phone?: string | null
          updated_at?: string
          weekly_off?: number[]
        }
        Relationships: [
          {
            foreignKeyName: "shops_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shops_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      stock: {
        Row: {
          card_type: Database["public"]["Enums"]["card_type"]
          expected_date: string | null
          id: string
          item_id: string
          quantity: number | null
          shop_id: string
          source: string
          status: Database["public"]["Enums"]["stock_status"]
          unit: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          card_type: Database["public"]["Enums"]["card_type"]
          expected_date?: string | null
          id?: string
          item_id: string
          quantity?: number | null
          shop_id: string
          source?: string
          status?: Database["public"]["Enums"]["stock_status"]
          unit?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          card_type?: Database["public"]["Enums"]["card_type"]
          expected_date?: string | null
          id?: string
          item_id?: string
          quantity?: number | null
          shop_id?: string
          source?: string
          status?: Database["public"]["Enums"]["stock_status"]
          unit?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_history: {
        Row: {
          card_type: Database["public"]["Enums"]["card_type"]
          changed_at: string
          changed_by: string | null
          id: string
          item_id: string
          new_quantity: number | null
          new_status: Database["public"]["Enums"]["stock_status"]
          old_quantity: number | null
          old_status: Database["public"]["Enums"]["stock_status"] | null
          shop_id: string
          source: string
        }
        ComputedFields: never
        Insert: {
          card_type: Database["public"]["Enums"]["card_type"]
          changed_at?: string
          changed_by?: string | null
          id?: string
          item_id: string
          new_quantity?: number | null
          new_status: Database["public"]["Enums"]["stock_status"]
          old_quantity?: number | null
          old_status?: Database["public"]["Enums"]["stock_status"] | null
          shop_id: string
          source: string
        }
        Update: {
          card_type?: Database["public"]["Enums"]["card_type"]
          changed_at?: string
          changed_by?: string | null
          id?: string
          item_id?: string
          new_quantity?: number | null
          new_status?: Database["public"]["Enums"]["stock_status"]
          old_quantity?: number | null
          old_status?: Database["public"]["Enums"]["stock_status"] | null
          shop_id?: string
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_history_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_history_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_history_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_reports: {
        Row: {
          admin_note: string | null
          created_at: string
          id: string
          reason: string
          resolved_at: string | null
          shop_id: string
          status: Database["public"]["Enums"]["report_status"]
          stock_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          created_at?: string
          id?: string
          reason: string
          resolved_at?: string | null
          shop_id: string
          status?: Database["public"]["Enums"]["report_status"]
          stock_id?: string | null
          user_id?: string
        }
        Update: {
          admin_note?: string | null
          created_at?: string
          id?: string
          reason?: string
          resolved_at?: string | null
          shop_id?: string
          status?: Database["public"]["Enums"]["report_status"]
          stock_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_reports_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_reports_stock_id_fkey"
            columns: ["stock_id"]
            isOneToOne: false
            referencedRelation: "stock"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_reports_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      voice_logs: {
        Row: {
          confirmed: boolean
          created_at: string
          id: string
          input: string
          language: string | null
          parsed_json: Json | null
          parser: string
          shop_id: string
          transcript: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          confirmed?: boolean
          created_at?: string
          id?: string
          input?: string
          language?: string | null
          parsed_json?: Json | null
          parser: string
          shop_id: string
          transcript: string
          user_id?: string | null
        }
        Update: {
          confirmed?: boolean
          created_at?: string
          id?: string
          input?: string
          language?: string | null
          parsed_json?: Json | null
          parser?: string
          shop_id?: string
          transcript?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "voice_logs_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "voice_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_shops_by_district: {
        Args: Record<PropertyKey, never>
        Returns: {
          district: string
          shops: number
        }[]
      }
      admin_weekly_signups: {
        Args: { p_weeks?: number }
        Returns: {
          new_users: number
          week_start: string
        }[]
      }
      approve_shop: { Args: { p_shop_id: string }; Returns: undefined }
      close_shop_appeal: {
        Args: { p_appeal_id: string; p_reply: string }
        Returns: undefined
      }
      holiday_tomorrow_audience: {
        Args: { p_date: string }
        Returns: {
          preferred_language: string
          reason: string
          shop_id: string
          shop_name: string
          user_id: string
        }[]
      }
      is_api_user: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_approved_shop: { Args: { p_shop_id: string }; Returns: boolean }
      is_my_selected_shop: { Args: { p_shop_id: string }; Returns: boolean }
      is_shop_owner: { Args: { p_shop_id: string }; Returns: boolean }
      is_super_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      mark_notifications_seen: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      nearby_shops: {
        Args: { p_lat: number; p_lng: number; p_radius_km?: number }
        Returns: {
          ard_number: string
          distance_km: number
          district: string
          id: string
          is_open_now: boolean
          lat: number
          lng: number
          place: string
          shop_name: string
        }[]
      }
      owns_shop: { Args: { p_shop_id: string }; Returns: boolean }
      reactivate_shop: { Args: { p_shop_id: string }; Returns: undefined }
      reject_shop: {
        Args: { p_reason: string; p_shop_id: string }
        Returns: undefined
      }
      resolve_my_shop_report: {
        Args: { p_report_id: string }
        Returns: undefined
      }
      resubmit_shop: { Args: { p_shop_id: string }; Returns: undefined }
      shop_follower_count: { Args: { p_shop_id: string }; Returns: number }
      shop_is_open_now: {
        Args: { p_at?: string; p_shop_id: string }
        Returns: boolean
      }
      shop_last_stock_updates: {
        Args: Record<PropertyKey, never>
        Returns: {
          last_stock_update: string
          shop_id: string
        }[]
      }
      shop_push_audience: {
        Args: {
          p_card_types: Database["public"]["Enums"]["card_type"][]
          p_shop_id: string
        }
        Returns: {
          preferred_language: string
          user_id: string
        }[]
      }
      stale_stock_owners: {
        Args: Record<PropertyKey, never>
        Returns: {
          last_update: string
          preferred_language: string
          shop_id: string
          shop_name: string
          user_id: string
        }[]
      }
      submit_shop_appeal: { Args: { p_message: string }; Returns: string }
      suspend_shop: {
        Args: { p_reason: string; p_shop_id: string }
        Returns: undefined
      }
    }
    Enums: {
      card_type: "AAY" | "PHH" | "NPS" | "NPNS"
      report_status: "open" | "resolved" | "dismissed"
      shop_status: "pending" | "approved" | "rejected" | "suspended"
      stock_status: "available" | "low" | "out_of_stock" | "expected"
      user_role: "user" | "shop_admin" | "super_admin"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      card_type: ["AAY", "PHH", "NPS", "NPNS"],
      report_status: ["open", "resolved", "dismissed"],
      shop_status: ["pending", "approved", "rejected", "suspended"],
      stock_status: ["available", "low", "out_of_stock", "expected"],
      user_role: ["user", "shop_admin", "super_admin"],
    },
  },
} as const
