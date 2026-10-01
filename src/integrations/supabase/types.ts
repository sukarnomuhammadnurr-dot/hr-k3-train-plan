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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      app_settings: {
        Row: {
          cover_url: string | null
          id: number
          logo_url: string | null
          theme_color: string | null
          updated_at: string
        }
        Insert: {
          cover_url?: string | null
          id?: number
          logo_url?: string | null
          theme_color?: string | null
          updated_at?: string
        }
        Update: {
          cover_url?: string | null
          id?: number
          logo_url?: string | null
          theme_color?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      companies: {
        Row: {
          address: string | null
          code: string
          cover_url: string | null
          created_at: string
          id: string
          info: string | null
          is_active: boolean
          logo_url: string | null
          name: string
          plan: string
          theme_color: string | null
        }
        Insert: {
          address?: string | null
          code: string
          cover_url?: string | null
          created_at?: string
          id?: string
          info?: string | null
          is_active?: boolean
          logo_url?: string | null
          name: string
          plan?: string
          theme_color?: string | null
        }
        Update: {
          address?: string | null
          code?: string
          cover_url?: string | null
          created_at?: string
          id?: string
          info?: string | null
          is_active?: boolean
          logo_url?: string | null
          name?: string
          plan?: string
          theme_color?: string | null
        }
        Relationships: []
      }
      company_members: {
        Row: {
          company_id: string
          created_at: string
          user_id: string
        }
        Insert: {
          company_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_members_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      evaluations: {
        Row: {
          aspects: Json | null
          categories: string[]
          category: string
          comment: string | null
          company_id: string
          created_at: string
          id: string
          material_name: string | null
          materials: string[]
          rating: number | null
          sentiment: string
          trainer_id: string | null
          trainer_name: string
        }
        Insert: {
          aspects?: Json | null
          categories?: string[]
          category: string
          comment?: string | null
          company_id: string
          created_at?: string
          id?: string
          material_name?: string | null
          materials?: string[]
          rating?: number | null
          sentiment: string
          trainer_id?: string | null
          trainer_name: string
        }
        Update: {
          aspects?: Json | null
          categories?: string[]
          category?: string
          comment?: string | null
          company_id?: string
          created_at?: string
          id?: string
          material_name?: string | null
          materials?: string[]
          rating?: number | null
          sentiment?: string
          trainer_id?: string | null
          trainer_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "evaluations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evaluations_trainer_id_fkey"
            columns: ["trainer_id"]
            isOneToOne: false
            referencedRelation: "trainers"
            referencedColumns: ["id"]
          },
        ]
      }
      materials: {
        Row: {
          class_scope: string | null
          company_id: string
          created_at: string
          end_time: string
          id: string
          is_active: boolean
          name: string
          next_material_id: string | null
          period: string
          role_key: string
          sort_order: number
          start_time: string
        }
        Insert: {
          class_scope?: string | null
          company_id?: string
          created_at?: string
          end_time: string
          id?: string
          is_active?: boolean
          name: string
          next_material_id?: string | null
          period: string
          role_key: string
          sort_order?: number
          start_time: string
        }
        Update: {
          class_scope?: string | null
          company_id?: string
          created_at?: string
          end_time?: string
          id?: string
          is_active?: boolean
          name?: string
          next_material_id?: string | null
          period?: string
          role_key?: string
          sort_order?: number
          start_time?: string
        }
        Relationships: [
          {
            foreignKeyName: "materials_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "materials_next_material_id_fkey"
            columns: ["next_material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_admins: {
        Row: {
          user_id: string
        }
        Insert: {
          user_id: string
        }
        Update: {
          user_id?: string
        }
        Relationships: []
      }
      schedule_sessions: {
        Row: {
          class_label: string
          company_id: string
          created_at: string
          day_index: number
          end_time: string
          id: string
          material_name: string
          period: string
          role_key: string
          schedule_id: string
          session_date: string
          sort_order: number
          start_time: string
          trainer_id: string | null
          trainer_name: string | null
        }
        Insert: {
          class_label?: string
          company_id?: string
          created_at?: string
          day_index: number
          end_time: string
          id?: string
          material_name: string
          period: string
          role_key: string
          schedule_id: string
          session_date: string
          sort_order?: number
          start_time: string
          trainer_id?: string | null
          trainer_name?: string | null
        }
        Update: {
          class_label?: string
          company_id?: string
          created_at?: string
          day_index?: number
          end_time?: string
          id?: string
          material_name?: string
          period?: string
          role_key?: string
          schedule_id?: string
          session_date?: string
          sort_order?: number
          start_time?: string
          trainer_id?: string | null
          trainer_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "schedule_sessions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_sessions_schedule_id_fkey"
            columns: ["schedule_id"]
            isOneToOne: false
            referencedRelation: "schedules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_sessions_trainer_id_fkey"
            columns: ["trainer_id"]
            isOneToOne: false
            referencedRelation: "trainers"
            referencedColumns: ["id"]
          },
        ]
      }
      schedules: {
        Row: {
          class_count: number
          company_id: string
          created_at: string
          days: number
          id: string
          start_date: string
          title: string
        }
        Insert: {
          class_count?: number
          company_id?: string
          created_at?: string
          days: number
          id?: string
          start_date: string
          title: string
        }
        Update: {
          class_count?: number
          company_id?: string
          created_at?: string
          days?: number
          id?: string
          start_date?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "schedules_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      session_history: {
        Row: {
          class_label: string | null
          company_id: string
          created_at: string
          id: string
          material_name: string | null
          new_trainer_name: string | null
          note: string
          old_trainer_name: string | null
          schedule_id: string
          session_date: string | null
          session_id: string | null
        }
        Insert: {
          class_label?: string | null
          company_id?: string
          created_at?: string
          id?: string
          material_name?: string | null
          new_trainer_name?: string | null
          note: string
          old_trainer_name?: string | null
          schedule_id: string
          session_date?: string | null
          session_id?: string | null
        }
        Update: {
          class_label?: string | null
          company_id?: string
          created_at?: string
          id?: string
          material_name?: string | null
          new_trainer_name?: string | null
          note?: string
          old_trainer_name?: string | null
          schedule_id?: string
          session_date?: string | null
          session_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "session_history_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_history_schedule_id_fkey"
            columns: ["schedule_id"]
            isOneToOne: false
            referencedRelation: "schedules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_history_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "schedule_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      trainers: {
        Row: {
          company_id: string
          created_at: string
          id: string
          name: string
          photo_url: string | null
          status: string
        }
        Insert: {
          company_id?: string
          created_at?: string
          id?: string
          name: string
          photo_url?: string | null
          status?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          name?: string
          photo_url?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "trainers_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      clear_evaluation_comments: { Args: { _ids: string[] }; Returns: number }
      current_company_id: { Args: never; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_super_admin: { Args: never; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "user"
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
      app_role: ["admin", "user"],
    },
  },
} as const
