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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      _trigger_debug: {
        Row: {
          bill_id: string | null
          bill_no: string | null
          checkpoint: string | null
          created_at: string | null
          error_msg: string | null
          id: number
          total_amount: number | null
          trigger_name: string | null
        }
        ComputedFields: never
        Insert: {
          bill_id?: string | null
          bill_no?: string | null
          checkpoint?: string | null
          created_at?: string | null
          error_msg?: string | null
          id?: number
          total_amount?: number | null
          trigger_name?: string | null
        }
        Update: {
          bill_id?: string | null
          bill_no?: string | null
          checkpoint?: string | null
          created_at?: string | null
          error_msg?: string | null
          id?: number
          total_amount?: number | null
          trigger_name?: string | null
        }
        Relationships: []
      }
      additional_charges: {
        Row: {
          admin_id: string | null
          amount: number
          branch_id: string | null
          charge_type: string
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          is_default: boolean
          name: string
          unit: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          amount?: number
          branch_id?: string | null
          charge_type: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          is_default?: boolean
          name: string
          unit?: string | null
          updated_at?: string
        }
        Update: {
          admin_id?: string | null
          amount?: number
          branch_id?: string | null
          charge_type?: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          is_default?: boolean
          name?: string
          unit?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "additional_charges_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_additional_charges_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_cleanup_logs: {
        Row: {
          admin_id: string
          before_date: string
          created_at: string
          deleted_counts: NonNullable<Json>
          id: string
          performed_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          before_date: string
          created_at?: string
          deleted_counts?: NonNullable<Json>
          id?: string
          performed_by?: string | null
          updated_at?: string
        }
        Update: {
          admin_id?: string
          before_date?: string
          created_at?: string
          deleted_counts?: NonNullable<Json>
          id?: string
          performed_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_admin_cleanup_logs_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_storage_alerts: {
        Row: {
          acknowledged: boolean
          admin_id: string
          branch_id: string | null
          created_at: string
          id: string
          kind: string
          percent: number
          threshold: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          acknowledged?: boolean
          admin_id: string
          branch_id?: string | null
          created_at?: string
          id?: string
          kind: string
          percent?: number
          threshold: number
          updated_at?: string
        }
        Update: {
          acknowledged?: boolean
          admin_id?: string
          branch_id?: string | null
          created_at?: string
          id?: string
          kind?: string
          percent?: number
          threshold?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_admin_storage_alerts_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_storage_quotas: {
        Row: {
          admin_id: string
          cleanup_permission: boolean
          created_at: string
          db_quota_mb: number | null
          file_quota_mb: number | null
          notes: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          cleanup_permission?: boolean
          created_at?: string
          db_quota_mb?: number | null
          file_quota_mb?: number | null
          notes?: string | null
          updated_at?: string
        }
        Update: {
          admin_id?: string
          cleanup_permission?: boolean
          created_at?: string
          db_quota_mb?: number | null
          file_quota_mb?: number | null
          notes?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_admin_storage_quotas_admin_id"
            columns: ["admin_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_storage_usage: {
        Row: {
          admin_id: string
          breakdown: NonNullable<Json>
          computed_at: string
          created_at: string
          db_bytes: number
          file_bytes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          breakdown?: NonNullable<Json>
          computed_at?: string
          created_at?: string
          db_bytes?: number
          file_bytes?: number
          updated_at?: string
        }
        Update: {
          admin_id?: string
          breakdown?: NonNullable<Json>
          computed_at?: string
          created_at?: string
          db_bytes?: number
          file_bytes?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_admin_storage_usage_admin_id"
            columns: ["admin_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      aggregator_integrations: {
        Row: {
          admin_id: string
          api_key: string | null
          branch_id: string | null
          created_at: string | null
          id: string
          is_active: boolean | null
          provider: string
          updated_at: string | null
          webhook_url: string | null
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          api_key?: string | null
          branch_id?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          provider: string
          updated_at?: string | null
          webhook_url?: string | null
        }
        Update: {
          admin_id?: string
          api_key?: string | null
          branch_id?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          provider?: string
          updated_at?: string | null
          webhook_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_aggregator_integrations_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_extracted_items: {
        Row: {
          category: string | null
          confidence_score: number | null
          created_at: string | null
          description: string | null
          id: string
          is_veg: boolean | null
          name: string
          price: number | null
          session_id: string | null
          status: string | null
          suggested_image_url: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          confidence_score?: number | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_veg?: boolean | null
          name: string
          price?: number | null
          session_id?: string | null
          status?: string | null
          suggested_image_url?: string | null
          updated_at?: string | null
        }
        Update: {
          category?: string | null
          confidence_score?: number | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_veg?: boolean | null
          name?: string
          price?: number | null
          session_id?: string | null
          status?: string | null
          suggested_image_url?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_extracted_items_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "ai_menu_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_insights_log: {
        Row: {
          admin_id: string
          branch_id: string | null
          created_at: string
          id: string
          kind: string
          tokens_used: number | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          branch_id?: string | null
          created_at?: string
          id?: string
          kind: string
          tokens_used?: number | null
          user_id?: string | null
        }
        Update: {
          admin_id?: string
          branch_id?: string | null
          created_at?: string
          id?: string
          kind?: string
          tokens_used?: number | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_ai_insights_log_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_menu_sessions: {
        Row: {
          branch_id: string | null
          created_at: string | null
          id: string
          raw_menu_url: string | null
          status: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          created_at?: string | null
          id?: string
          raw_menu_url?: string | null
          status?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          branch_id?: string | null
          created_at?: string | null
          id?: string
          raw_menu_url?: string | null
          status?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_menu_sessions_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_usage_limits: {
        Row: {
          admin_id: string
          enabled: boolean
          last_used_at: string | null
          lifetime_quota: number | null
          lifetime_used: number
          period: string
          period_started_at: string
          quota: number
          updated_at: string
          used_count: number
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          enabled?: boolean
          last_used_at?: string | null
          lifetime_quota?: number | null
          lifetime_used?: number
          period?: string
          period_started_at?: string
          quota?: number
          updated_at?: string
          used_count?: number
        }
        Update: {
          admin_id?: string
          enabled?: boolean
          last_used_at?: string | null
          lifetime_quota?: number | null
          lifetime_used?: number
          period?: string
          period_started_at?: string
          quota?: number
          updated_at?: string
          used_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_ai_usage_limits_admin_id"
            columns: ["admin_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      anti_theft_alerts: {
        Row: {
          acknowledged: boolean | null
          acknowledged_at: string | null
          acknowledged_by: string | null
          admin_id: string | null
          alert_type: string
          amount: number | null
          bill_id: string | null
          bill_no: string | null
          branch_id: string | null
          cashier_name: string | null
          cashier_user_id: string | null
          created_at: string | null
          details: Json | null
          id: string
          severity: string | null
        }
        ComputedFields: never
        Insert: {
          acknowledged?: boolean | null
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          admin_id?: string | null
          alert_type: string
          amount?: number | null
          bill_id?: string | null
          bill_no?: string | null
          branch_id?: string | null
          cashier_name?: string | null
          cashier_user_id?: string | null
          created_at?: string | null
          details?: Json | null
          id?: string
          severity?: string | null
        }
        Update: {
          acknowledged?: boolean | null
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          admin_id?: string | null
          alert_type?: string
          amount?: number | null
          bill_id?: string | null
          bill_no?: string | null
          branch_id?: string | null
          cashier_name?: string | null
          cashier_user_id?: string | null
          created_at?: string | null
          details?: Json | null
          id?: string
          severity?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "anti_theft_alerts_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anti_theft_alerts_bill_id_fkey"
            columns: ["bill_id"]
            isOneToOne: false
            referencedRelation: "bills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anti_theft_alerts_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          id: boolean
          powered_by_contact: string | null
          privacy_policy: string | null
          show_powered_by_watermark: boolean | null
          show_support_custom: boolean
          show_support_email: boolean
          show_support_phone: boolean
          show_support_whatsapp: boolean
          signup_enabled: boolean
          support_custom_details: string | null
          support_email: string | null
          support_phone: string | null
          support_whatsapp: string | null
          terms_and_conditions: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          powered_by_contact?: string | null
          privacy_policy?: string | null
          show_powered_by_watermark?: boolean | null
          show_support_custom?: boolean
          show_support_email?: boolean
          show_support_phone?: boolean
          show_support_whatsapp?: boolean
          signup_enabled?: boolean
          support_custom_details?: string | null
          support_email?: string | null
          support_phone?: string | null
          support_whatsapp?: string | null
          terms_and_conditions?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: boolean
          powered_by_contact?: string | null
          privacy_policy?: string | null
          show_powered_by_watermark?: boolean | null
          show_support_custom?: boolean
          show_support_email?: boolean
          show_support_phone?: boolean
          show_support_whatsapp?: boolean
          signup_enabled?: boolean
          support_custom_details?: string | null
          support_email?: string | null
          support_phone?: string | null
          support_whatsapp?: string | null
          terms_and_conditions?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      appointments: {
        Row: {
          admin_id: string
          branch_id: string | null
          created_at: string
          customer_id: string
          end_time: string
          id: string
          notes: string | null
          provider_id: string
          service_name: string
          start_time: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          branch_id?: string | null
          created_at?: string
          customer_id: string
          end_time: string
          id?: string
          notes?: string | null
          provider_id: string
          service_name: string
          start_time: string
          status?: string
          updated_at?: string
        }
        Update: {
          admin_id?: string
          branch_id?: string | null
          created_at?: string
          customer_id?: string
          end_time?: string
          id?: string
          notes?: string | null
          provider_id?: string
          service_name?: string
          start_time?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_appointments_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      auth_providers: {
        Row: {
          id: string
          last_used_at: string | null
          linked_at: string | null
          metadata: Json | null
          profile_id: string
          provider: string
          provider_uid: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          last_used_at?: string | null
          linked_at?: string | null
          metadata?: Json | null
          profile_id: string
          provider: string
          provider_uid: string
        }
        Update: {
          id?: string
          last_used_at?: string | null
          linked_at?: string | null
          metadata?: Json | null
          profile_id?: string
          provider?: string
          provider_uid?: string
        }
        Relationships: [
          {
            foreignKeyName: "auth_providers_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      auth_rate_limits: {
        Row: {
          action: string
          bucket_key: string
          created_at: string
          hits: number
          id: string
          updated_at: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          action: string
          bucket_key: string
          created_at?: string
          hits?: number
          id?: string
          updated_at?: string
          window_start?: string
        }
        Update: {
          action?: string
          bucket_key?: string
          created_at?: string
          hits?: number
          id?: string
          updated_at?: string
          window_start?: string
        }
        Relationships: []
      }
      backup_logs: {
        Row: {
          backup_time: string
          created_at: string
          details: string | null
          file_name: string | null
          file_size: number | null
          id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          backup_time?: string
          created_at?: string
          details?: string | null
          file_name?: string | null
          file_size?: number | null
          id?: string
          status: string
        }
        Update: {
          backup_time?: string
          created_at?: string
          details?: string | null
          file_name?: string | null
          file_size?: number | null
          id?: string
          status?: string
        }
        Relationships: []
      }
      backup_settings: {
        Row: {
          backup_times: string[]
          gdrive_credentials: Json | null
          gdrive_folder_id: string | null
          id: string
          is_enabled: boolean
          retention_days: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          backup_times?: string[]
          gdrive_credentials?: Json | null
          gdrive_folder_id?: string | null
          id?: string
          is_enabled?: boolean
          retention_days?: number
          updated_at?: string
        }
        Update: {
          backup_times?: string[]
          gdrive_credentials?: Json | null
          gdrive_folder_id?: string | null
          id?: string
          is_enabled?: boolean
          retention_days?: number
          updated_at?: string
        }
        Relationships: []
      }
      bill_items: {
        Row: {
          base_value: number | null
          bill_id: string
          billing_type: string | null
          created_at: string
          hsn_code: string | null
          id: string
          item_id: string | null
          item_name_override: string | null
          price: number
          quantity: number
          tax_amount: number | null
          tax_rate: number | null
          tax_rate_snapshot: number | null
          tax_type: string | null
          taxable_amount: number | null
          total: number
          unit: string | null
          variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          base_value?: number | null
          bill_id: string
          billing_type?: string | null
          created_at?: string
          hsn_code?: string | null
          id?: string
          item_id?: string | null
          item_name_override?: string | null
          price: number
          quantity: number
          tax_amount?: number | null
          tax_rate?: number | null
          tax_rate_snapshot?: number | null
          tax_type?: string | null
          taxable_amount?: number | null
          total: number
          unit?: string | null
          variant_id?: string | null
        }
        Update: {
          base_value?: number | null
          bill_id?: string
          billing_type?: string | null
          created_at?: string
          hsn_code?: string | null
          id?: string
          item_id?: string | null
          item_name_override?: string | null
          price?: number
          quantity?: number
          tax_amount?: number | null
          tax_rate?: number | null
          tax_rate_snapshot?: number | null
          tax_type?: string | null
          taxable_amount?: number | null
          total?: number
          unit?: string | null
          variant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bill_items_bill_id_fkey"
            columns: ["bill_id"]
            isOneToOne: false
            referencedRelation: "bills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bill_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bill_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "item_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      bill_items_archive: {
        Row: {
          archive_updated_at: string
          archived_at: string
          base_value: number | null
          bill_date: string
          bill_id: string
          billing_type: string | null
          created_at: string
          hsn_code: string | null
          id: string
          item_id: string | null
          item_name_override: string | null
          price: number
          quantity: number
          tax_amount: number | null
          tax_rate: number | null
          tax_rate_snapshot: number | null
          tax_type: string | null
          taxable_amount: number | null
          total: number
          unit: string | null
          variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          archive_updated_at?: string
          archived_at?: string
          base_value?: number | null
          bill_date: string
          bill_id: string
          billing_type?: string | null
          created_at?: string
          hsn_code?: string | null
          id?: string
          item_id?: string | null
          item_name_override?: string | null
          price: number
          quantity: number
          tax_amount?: number | null
          tax_rate?: number | null
          tax_rate_snapshot?: number | null
          tax_type?: string | null
          taxable_amount?: number | null
          total: number
          unit?: string | null
          variant_id?: string | null
        }
        Update: {
          archive_updated_at?: string
          archived_at?: string
          base_value?: number | null
          bill_date?: string
          bill_id?: string
          billing_type?: string | null
          created_at?: string
          hsn_code?: string | null
          id?: string
          item_id?: string | null
          item_name_override?: string | null
          price?: number
          quantity?: number
          tax_amount?: number | null
          tax_rate?: number | null
          tax_rate_snapshot?: number | null
          tax_type?: string | null
          taxable_amount?: number | null
          total?: number
          unit?: string | null
          variant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bill_items_archive_bill_date_bill_id_fkey"
            columns: ["bill_date", "bill_id"]
            isOneToOne: false
            referencedRelation: "bills_archive"
            referencedColumns: ["date", "id"]
          },
        ]
      }
      bill_items_archive_202511: {
        Row: {
          archive_updated_at: string
          archived_at: string
          base_value: number | null
          bill_date: string
          bill_id: string
          billing_type: string | null
          created_at: string
          hsn_code: string | null
          id: string
          item_id: string | null
          item_name_override: string | null
          price: number
          quantity: number
          tax_amount: number | null
          tax_rate: number | null
          tax_rate_snapshot: number | null
          tax_type: string | null
          taxable_amount: number | null
          total: number
          unit: string | null
          variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          archive_updated_at?: string
          archived_at?: string
          base_value?: number | null
          bill_date: string
          bill_id: string
          billing_type?: string | null
          created_at?: string
          hsn_code?: string | null
          id?: string
          item_id?: string | null
          item_name_override?: string | null
          price: number
          quantity: number
          tax_amount?: number | null
          tax_rate?: number | null
          tax_rate_snapshot?: number | null
          tax_type?: string | null
          taxable_amount?: number | null
          total: number
          unit?: string | null
          variant_id?: string | null
        }
        Update: {
          archive_updated_at?: string
          archived_at?: string
          base_value?: number | null
          bill_date?: string
          bill_id?: string
          billing_type?: string | null
          created_at?: string
          hsn_code?: string | null
          id?: string
          item_id?: string | null
          item_name_override?: string | null
          price?: number
          quantity?: number
          tax_amount?: number | null
          tax_rate?: number | null
          tax_rate_snapshot?: number | null
          tax_type?: string | null
          taxable_amount?: number | null
          total?: number
          unit?: string | null
          variant_id?: string | null
        }
        Relationships: []
      }
      bill_items_archive_202512: {
        Row: {
          archive_updated_at: string
          archived_at: string
          base_value: number | null
          bill_date: string
          bill_id: string
          billing_type: string | null
          created_at: string
          hsn_code: string | null
          id: string
          item_id: string | null
          item_name_override: string | null
          price: number
          quantity: number
          tax_amount: number | null
          tax_rate: number | null
          tax_rate_snapshot: number | null
          tax_type: string | null
          taxable_amount: number | null
          total: number
          unit: string | null
          variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          archive_updated_at?: string
          archived_at?: string
          base_value?: number | null
          bill_date: string
          bill_id: string
          billing_type?: string | null
          created_at?: string
          hsn_code?: string | null
          id?: string
          item_id?: string | null
          item_name_override?: string | null
          price: number
          quantity: number
          tax_amount?: number | null
          tax_rate?: number | null
          tax_rate_snapshot?: number | null
          tax_type?: string | null
          taxable_amount?: number | null
          total: number
          unit?: string | null
          variant_id?: string | null
        }
        Update: {
          archive_updated_at?: string
          archived_at?: string
          base_value?: number | null
          bill_date?: string
          bill_id?: string
          billing_type?: string | null
          created_at?: string
          hsn_code?: string | null
          id?: string
          item_id?: string | null
          item_name_override?: string | null
          price?: number
          quantity?: number
          tax_amount?: number | null
          tax_rate?: number | null
          tax_rate_snapshot?: number | null
          tax_type?: string | null
          taxable_amount?: number | null
          total?: number
          unit?: string | null
          variant_id?: string | null
        }
        Relationships: []
      }
      bill_items_archive_202601: {
        Row: {
          archive_updated_at: string
          archived_at: string
          base_value: number | null
          bill_date: string
          bill_id: string
          billing_type: string | null
          created_at: string
          hsn_code: string | null
          id: string
          item_id: string | null
          item_name_override: string | null
          price: number
          quantity: number
          tax_amount: number | null
          tax_rate: number | null
          tax_rate_snapshot: number | null
          tax_type: string | null
          taxable_amount: number | null
          total: number
          unit: string | null
          variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          archive_updated_at?: string
          archived_at?: string
          base_value?: number | null
          bill_date: string
          bill_id: string
          billing_type?: string | null
          created_at?: string
          hsn_code?: string | null
          id?: string
          item_id?: string | null
          item_name_override?: string | null
          price: number
          quantity: number
          tax_amount?: number | null
          tax_rate?: number | null
          tax_rate_snapshot?: number | null
          tax_type?: string | null
          taxable_amount?: number | null
          total: number
          unit?: string | null
          variant_id?: string | null
        }
        Update: {
          archive_updated_at?: string
          archived_at?: string
          base_value?: number | null
          bill_date?: string
          bill_id?: string
          billing_type?: string | null
          created_at?: string
          hsn_code?: string | null
          id?: string
          item_id?: string | null
          item_name_override?: string | null
          price?: number
          quantity?: number
          tax_amount?: number | null
          tax_rate?: number | null
          tax_rate_snapshot?: number | null
          tax_type?: string | null
          taxable_amount?: number | null
          total?: number
          unit?: string | null
          variant_id?: string | null
        }
        Relationships: []
      }
      bill_items_archive_202602: {
        Row: {
          archive_updated_at: string
          archived_at: string
          base_value: number | null
          bill_date: string
          bill_id: string
          billing_type: string | null
          created_at: string
          hsn_code: string | null
          id: string
          item_id: string | null
          item_name_override: string | null
          price: number
          quantity: number
          tax_amount: number | null
          tax_rate: number | null
          tax_rate_snapshot: number | null
          tax_type: string | null
          taxable_amount: number | null
          total: number
          unit: string | null
          variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          archive_updated_at?: string
          archived_at?: string
          base_value?: number | null
          bill_date: string
          bill_id: string
          billing_type?: string | null
          created_at?: string
          hsn_code?: string | null
          id?: string
          item_id?: string | null
          item_name_override?: string | null
          price: number
          quantity: number
          tax_amount?: number | null
          tax_rate?: number | null
          tax_rate_snapshot?: number | null
          tax_type?: string | null
          taxable_amount?: number | null
          total: number
          unit?: string | null
          variant_id?: string | null
        }
        Update: {
          archive_updated_at?: string
          archived_at?: string
          base_value?: number | null
          bill_date?: string
          bill_id?: string
          billing_type?: string | null
          created_at?: string
          hsn_code?: string | null
          id?: string
          item_id?: string | null
          item_name_override?: string | null
          price?: number
          quantity?: number
          tax_amount?: number | null
          tax_rate?: number | null
          tax_rate_snapshot?: number | null
          tax_type?: string | null
          taxable_amount?: number | null
          total?: number
          unit?: string | null
          variant_id?: string | null
        }
        Relationships: []
      }
      bill_items_archive_202603: {
        Row: {
          archive_updated_at: string
          archived_at: string
          base_value: number | null
          bill_date: string
          bill_id: string
          billing_type: string | null
          created_at: string
          hsn_code: string | null
          id: string
          item_id: string | null
          item_name_override: string | null
          price: number
          quantity: number
          tax_amount: number | null
          tax_rate: number | null
          tax_rate_snapshot: number | null
          tax_type: string | null
          taxable_amount: number | null
          total: number
          unit: string | null
          variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          archive_updated_at?: string
          archived_at?: string
          base_value?: number | null
          bill_date: string
          bill_id: string
          billing_type?: string | null
          created_at?: string
          hsn_code?: string | null
          id?: string
          item_id?: string | null
          item_name_override?: string | null
          price: number
          quantity: number
          tax_amount?: number | null
          tax_rate?: number | null
          tax_rate_snapshot?: number | null
          tax_type?: string | null
          taxable_amount?: number | null
          total: number
          unit?: string | null
          variant_id?: string | null
        }
        Update: {
          archive_updated_at?: string
          archived_at?: string
          base_value?: number | null
          bill_date?: string
          bill_id?: string
          billing_type?: string | null
          created_at?: string
          hsn_code?: string | null
          id?: string
          item_id?: string | null
          item_name_override?: string | null
          price?: number
          quantity?: number
          tax_amount?: number | null
          tax_rate?: number | null
          tax_rate_snapshot?: number | null
          tax_type?: string | null
          taxable_amount?: number | null
          total?: number
          unit?: string | null
          variant_id?: string | null
        }
        Relationships: []
      }
      bill_items_archive_202604: {
        Row: {
          archive_updated_at: string
          archived_at: string
          base_value: number | null
          bill_date: string
          bill_id: string
          billing_type: string | null
          created_at: string
          hsn_code: string | null
          id: string
          item_id: string | null
          item_name_override: string | null
          price: number
          quantity: number
          tax_amount: number | null
          tax_rate: number | null
          tax_rate_snapshot: number | null
          tax_type: string | null
          taxable_amount: number | null
          total: number
          unit: string | null
          variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          archive_updated_at?: string
          archived_at?: string
          base_value?: number | null
          bill_date: string
          bill_id: string
          billing_type?: string | null
          created_at?: string
          hsn_code?: string | null
          id?: string
          item_id?: string | null
          item_name_override?: string | null
          price: number
          quantity: number
          tax_amount?: number | null
          tax_rate?: number | null
          tax_rate_snapshot?: number | null
          tax_type?: string | null
          taxable_amount?: number | null
          total: number
          unit?: string | null
          variant_id?: string | null
        }
        Update: {
          archive_updated_at?: string
          archived_at?: string
          base_value?: number | null
          bill_date?: string
          bill_id?: string
          billing_type?: string | null
          created_at?: string
          hsn_code?: string | null
          id?: string
          item_id?: string | null
          item_name_override?: string | null
          price?: number
          quantity?: number
          tax_amount?: number | null
          tax_rate?: number | null
          tax_rate_snapshot?: number | null
          tax_type?: string | null
          taxable_amount?: number | null
          total?: number
          unit?: string | null
          variant_id?: string | null
        }
        Relationships: []
      }
      bill_items_archive_202605: {
        Row: {
          archive_updated_at: string
          archived_at: string
          base_value: number | null
          bill_date: string
          bill_id: string
          billing_type: string | null
          created_at: string
          hsn_code: string | null
          id: string
          item_id: string | null
          item_name_override: string | null
          price: number
          quantity: number
          tax_amount: number | null
          tax_rate: number | null
          tax_rate_snapshot: number | null
          tax_type: string | null
          taxable_amount: number | null
          total: number
          unit: string | null
          variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          archive_updated_at?: string
          archived_at?: string
          base_value?: number | null
          bill_date: string
          bill_id: string
          billing_type?: string | null
          created_at?: string
          hsn_code?: string | null
          id?: string
          item_id?: string | null
          item_name_override?: string | null
          price: number
          quantity: number
          tax_amount?: number | null
          tax_rate?: number | null
          tax_rate_snapshot?: number | null
          tax_type?: string | null
          taxable_amount?: number | null
          total: number
          unit?: string | null
          variant_id?: string | null
        }
        Update: {
          archive_updated_at?: string
          archived_at?: string
          base_value?: number | null
          bill_date?: string
          bill_id?: string
          billing_type?: string | null
          created_at?: string
          hsn_code?: string | null
          id?: string
          item_id?: string | null
          item_name_override?: string | null
          price?: number
          quantity?: number
          tax_amount?: number | null
          tax_rate?: number | null
          tax_rate_snapshot?: number | null
          tax_type?: string | null
          taxable_amount?: number | null
          total?: number
          unit?: string | null
          variant_id?: string | null
        }
        Relationships: []
      }
      bill_items_archive_202606: {
        Row: {
          archive_updated_at: string
          archived_at: string
          base_value: number | null
          bill_date: string
          bill_id: string
          billing_type: string | null
          created_at: string
          hsn_code: string | null
          id: string
          item_id: string | null
          item_name_override: string | null
          price: number
          quantity: number
          tax_amount: number | null
          tax_rate: number | null
          tax_rate_snapshot: number | null
          tax_type: string | null
          taxable_amount: number | null
          total: number
          unit: string | null
          variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          archive_updated_at?: string
          archived_at?: string
          base_value?: number | null
          bill_date: string
          bill_id: string
          billing_type?: string | null
          created_at?: string
          hsn_code?: string | null
          id?: string
          item_id?: string | null
          item_name_override?: string | null
          price: number
          quantity: number
          tax_amount?: number | null
          tax_rate?: number | null
          tax_rate_snapshot?: number | null
          tax_type?: string | null
          taxable_amount?: number | null
          total: number
          unit?: string | null
          variant_id?: string | null
        }
        Update: {
          archive_updated_at?: string
          archived_at?: string
          base_value?: number | null
          bill_date?: string
          bill_id?: string
          billing_type?: string | null
          created_at?: string
          hsn_code?: string | null
          id?: string
          item_id?: string | null
          item_name_override?: string | null
          price?: number
          quantity?: number
          tax_amount?: number | null
          tax_rate?: number | null
          tax_rate_snapshot?: number | null
          tax_type?: string | null
          taxable_amount?: number | null
          total?: number
          unit?: string | null
          variant_id?: string | null
        }
        Relationships: []
      }
      bill_items_archive_202607: {
        Row: {
          archive_updated_at: string
          archived_at: string
          base_value: number | null
          bill_date: string
          bill_id: string
          billing_type: string | null
          created_at: string
          hsn_code: string | null
          id: string
          item_id: string | null
          item_name_override: string | null
          price: number
          quantity: number
          tax_amount: number | null
          tax_rate: number | null
          tax_rate_snapshot: number | null
          tax_type: string | null
          taxable_amount: number | null
          total: number
          unit: string | null
          variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          archive_updated_at?: string
          archived_at?: string
          base_value?: number | null
          bill_date: string
          bill_id: string
          billing_type?: string | null
          created_at?: string
          hsn_code?: string | null
          id?: string
          item_id?: string | null
          item_name_override?: string | null
          price: number
          quantity: number
          tax_amount?: number | null
          tax_rate?: number | null
          tax_rate_snapshot?: number | null
          tax_type?: string | null
          taxable_amount?: number | null
          total: number
          unit?: string | null
          variant_id?: string | null
        }
        Update: {
          archive_updated_at?: string
          archived_at?: string
          base_value?: number | null
          bill_date?: string
          bill_id?: string
          billing_type?: string | null
          created_at?: string
          hsn_code?: string | null
          id?: string
          item_id?: string | null
          item_name_override?: string | null
          price?: number
          quantity?: number
          tax_amount?: number | null
          tax_rate?: number | null
          tax_rate_snapshot?: number | null
          tax_type?: string | null
          taxable_amount?: number | null
          total?: number
          unit?: string | null
          variant_id?: string | null
        }
        Relationships: []
      }
      bill_items_archive_202608: {
        Row: {
          archive_updated_at: string
          archived_at: string
          base_value: number | null
          bill_date: string
          bill_id: string
          billing_type: string | null
          created_at: string
          hsn_code: string | null
          id: string
          item_id: string | null
          item_name_override: string | null
          price: number
          quantity: number
          tax_amount: number | null
          tax_rate: number | null
          tax_rate_snapshot: number | null
          tax_type: string | null
          taxable_amount: number | null
          total: number
          unit: string | null
          variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          archive_updated_at?: string
          archived_at?: string
          base_value?: number | null
          bill_date: string
          bill_id: string
          billing_type?: string | null
          created_at?: string
          hsn_code?: string | null
          id?: string
          item_id?: string | null
          item_name_override?: string | null
          price: number
          quantity: number
          tax_amount?: number | null
          tax_rate?: number | null
          tax_rate_snapshot?: number | null
          tax_type?: string | null
          taxable_amount?: number | null
          total: number
          unit?: string | null
          variant_id?: string | null
        }
        Update: {
          archive_updated_at?: string
          archived_at?: string
          base_value?: number | null
          bill_date?: string
          bill_id?: string
          billing_type?: string | null
          created_at?: string
          hsn_code?: string | null
          id?: string
          item_id?: string | null
          item_name_override?: string | null
          price?: number
          quantity?: number
          tax_amount?: number | null
          tax_rate?: number | null
          tax_rate_snapshot?: number | null
          tax_type?: string | null
          taxable_amount?: number | null
          total?: number
          unit?: string | null
          variant_id?: string | null
        }
        Relationships: []
      }
      bill_items_archive_202609: {
        Row: {
          archive_updated_at: string
          archived_at: string
          base_value: number | null
          bill_date: string
          bill_id: string
          billing_type: string | null
          created_at: string
          hsn_code: string | null
          id: string
          item_id: string | null
          item_name_override: string | null
          price: number
          quantity: number
          tax_amount: number | null
          tax_rate: number | null
          tax_rate_snapshot: number | null
          tax_type: string | null
          taxable_amount: number | null
          total: number
          unit: string | null
          variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          archive_updated_at?: string
          archived_at?: string
          base_value?: number | null
          bill_date: string
          bill_id: string
          billing_type?: string | null
          created_at?: string
          hsn_code?: string | null
          id?: string
          item_id?: string | null
          item_name_override?: string | null
          price: number
          quantity: number
          tax_amount?: number | null
          tax_rate?: number | null
          tax_rate_snapshot?: number | null
          tax_type?: string | null
          taxable_amount?: number | null
          total: number
          unit?: string | null
          variant_id?: string | null
        }
        Update: {
          archive_updated_at?: string
          archived_at?: string
          base_value?: number | null
          bill_date?: string
          bill_id?: string
          billing_type?: string | null
          created_at?: string
          hsn_code?: string | null
          id?: string
          item_id?: string | null
          item_name_override?: string | null
          price?: number
          quantity?: number
          tax_amount?: number | null
          tax_rate?: number | null
          tax_rate_snapshot?: number | null
          tax_type?: string | null
          taxable_amount?: number | null
          total?: number
          unit?: string | null
          variant_id?: string | null
        }
        Relationships: []
      }
      bill_items_archive_202610: {
        Row: {
          archive_updated_at: string
          archived_at: string
          base_value: number | null
          bill_date: string
          bill_id: string
          billing_type: string | null
          created_at: string
          hsn_code: string | null
          id: string
          item_id: string | null
          item_name_override: string | null
          price: number
          quantity: number
          tax_amount: number | null
          tax_rate: number | null
          tax_rate_snapshot: number | null
          tax_type: string | null
          taxable_amount: number | null
          total: number
          unit: string | null
          variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          archive_updated_at?: string
          archived_at?: string
          base_value?: number | null
          bill_date: string
          bill_id: string
          billing_type?: string | null
          created_at?: string
          hsn_code?: string | null
          id?: string
          item_id?: string | null
          item_name_override?: string | null
          price: number
          quantity: number
          tax_amount?: number | null
          tax_rate?: number | null
          tax_rate_snapshot?: number | null
          tax_type?: string | null
          taxable_amount?: number | null
          total: number
          unit?: string | null
          variant_id?: string | null
        }
        Update: {
          archive_updated_at?: string
          archived_at?: string
          base_value?: number | null
          bill_date?: string
          bill_id?: string
          billing_type?: string | null
          created_at?: string
          hsn_code?: string | null
          id?: string
          item_id?: string | null
          item_name_override?: string | null
          price?: number
          quantity?: number
          tax_amount?: number | null
          tax_rate?: number | null
          tax_rate_snapshot?: number | null
          tax_type?: string | null
          taxable_amount?: number | null
          total?: number
          unit?: string | null
          variant_id?: string | null
        }
        Relationships: []
      }
      bill_items_archive_202611: {
        Row: {
          archive_updated_at: string
          archived_at: string
          base_value: number | null
          bill_date: string
          bill_id: string
          billing_type: string | null
          created_at: string
          hsn_code: string | null
          id: string
          item_id: string | null
          item_name_override: string | null
          price: number
          quantity: number
          tax_amount: number | null
          tax_rate: number | null
          tax_rate_snapshot: number | null
          tax_type: string | null
          taxable_amount: number | null
          total: number
          unit: string | null
          variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          archive_updated_at?: string
          archived_at?: string
          base_value?: number | null
          bill_date: string
          bill_id: string
          billing_type?: string | null
          created_at?: string
          hsn_code?: string | null
          id?: string
          item_id?: string | null
          item_name_override?: string | null
          price: number
          quantity: number
          tax_amount?: number | null
          tax_rate?: number | null
          tax_rate_snapshot?: number | null
          tax_type?: string | null
          taxable_amount?: number | null
          total: number
          unit?: string | null
          variant_id?: string | null
        }
        Update: {
          archive_updated_at?: string
          archived_at?: string
          base_value?: number | null
          bill_date?: string
          bill_id?: string
          billing_type?: string | null
          created_at?: string
          hsn_code?: string | null
          id?: string
          item_id?: string | null
          item_name_override?: string | null
          price?: number
          quantity?: number
          tax_amount?: number | null
          tax_rate?: number | null
          tax_rate_snapshot?: number | null
          tax_type?: string | null
          taxable_amount?: number | null
          total?: number
          unit?: string | null
          variant_id?: string | null
        }
        Relationships: []
      }
      bill_items_archive_202612: {
        Row: {
          archive_updated_at: string
          archived_at: string
          base_value: number | null
          bill_date: string
          bill_id: string
          billing_type: string | null
          created_at: string
          hsn_code: string | null
          id: string
          item_id: string | null
          item_name_override: string | null
          price: number
          quantity: number
          tax_amount: number | null
          tax_rate: number | null
          tax_rate_snapshot: number | null
          tax_type: string | null
          taxable_amount: number | null
          total: number
          unit: string | null
          variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          archive_updated_at?: string
          archived_at?: string
          base_value?: number | null
          bill_date: string
          bill_id: string
          billing_type?: string | null
          created_at?: string
          hsn_code?: string | null
          id?: string
          item_id?: string | null
          item_name_override?: string | null
          price: number
          quantity: number
          tax_amount?: number | null
          tax_rate?: number | null
          tax_rate_snapshot?: number | null
          tax_type?: string | null
          taxable_amount?: number | null
          total: number
          unit?: string | null
          variant_id?: string | null
        }
        Update: {
          archive_updated_at?: string
          archived_at?: string
          base_value?: number | null
          bill_date?: string
          bill_id?: string
          billing_type?: string | null
          created_at?: string
          hsn_code?: string | null
          id?: string
          item_id?: string | null
          item_name_override?: string | null
          price?: number
          quantity?: number
          tax_amount?: number | null
          tax_rate?: number | null
          tax_rate_snapshot?: number | null
          tax_type?: string | null
          taxable_amount?: number | null
          total?: number
          unit?: string | null
          variant_id?: string | null
        }
        Relationships: []
      }
      bill_items_archive_202701: {
        Row: {
          archive_updated_at: string
          archived_at: string
          base_value: number | null
          bill_date: string
          bill_id: string
          billing_type: string | null
          created_at: string
          hsn_code: string | null
          id: string
          item_id: string | null
          item_name_override: string | null
          price: number
          quantity: number
          tax_amount: number | null
          tax_rate: number | null
          tax_rate_snapshot: number | null
          tax_type: string | null
          taxable_amount: number | null
          total: number
          unit: string | null
          variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          archive_updated_at?: string
          archived_at?: string
          base_value?: number | null
          bill_date: string
          bill_id: string
          billing_type?: string | null
          created_at?: string
          hsn_code?: string | null
          id?: string
          item_id?: string | null
          item_name_override?: string | null
          price: number
          quantity: number
          tax_amount?: number | null
          tax_rate?: number | null
          tax_rate_snapshot?: number | null
          tax_type?: string | null
          taxable_amount?: number | null
          total: number
          unit?: string | null
          variant_id?: string | null
        }
        Update: {
          archive_updated_at?: string
          archived_at?: string
          base_value?: number | null
          bill_date?: string
          bill_id?: string
          billing_type?: string | null
          created_at?: string
          hsn_code?: string | null
          id?: string
          item_id?: string | null
          item_name_override?: string | null
          price?: number
          quantity?: number
          tax_amount?: number | null
          tax_rate?: number | null
          tax_rate_snapshot?: number | null
          tax_type?: string | null
          taxable_amount?: number | null
          total?: number
          unit?: string | null
          variant_id?: string | null
        }
        Relationships: []
      }
      bill_order_events: {
        Row: {
          admin_id: string
          bill_id: string
          bill_no: string | null
          branch_id: string | null
          kitchen_status: string | null
          service_status: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          bill_id: string
          bill_no?: string | null
          branch_id?: string | null
          kitchen_status?: string | null
          service_status?: string | null
          updated_at?: string
        }
        Update: {
          admin_id?: string
          bill_id?: string
          bill_no?: string | null
          branch_id?: string | null
          kitchen_status?: string | null
          service_status?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bill_order_events_bill_id_fkey"
            columns: ["bill_id"]
            isOneToOne: true
            referencedRelation: "bills"
            referencedColumns: ["id"]
          },
        ]
      }
      bills: {
        Row: {
          additional_charges: Json | null
          admin_id: string | null
          bill_no: string
          billing_type: string | null
          branch_id: string | null
          channel: string
          created_at: string
          created_by: string
          customer_gstin: string | null
          customer_mobile: string | null
          customer_phone: string | null
          date: string
          discount: number | null
          doctor_name: string | null
          due_amount: number | null
          eta_minutes: number | null
          eta_updated_at: string | null
          id: string
          is_deleted: boolean | null
          is_edited: boolean | null
          kitchen_status: string | null
          order_type: string | null
          paid_amount: number | null
          payment_details: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"]
          payment_status: string | null
          prescription_image_url: string | null
          provider_id: string | null
          round_off: number | null
          service_status: string | null
          status_updated_at: string | null
          table_no: string | null
          tax_summary: Json | null
          total_amount: number
          total_tax: number | null
          whatsapp_sent: boolean | null
          whatsapp_sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          additional_charges?: Json | null
          admin_id?: string | null
          bill_no: string
          billing_type?: string | null
          branch_id?: string | null
          channel?: string
          created_at?: string
          created_by: string
          customer_gstin?: string | null
          customer_mobile?: string | null
          customer_phone?: string | null
          date?: string
          discount?: number | null
          doctor_name?: string | null
          due_amount?: number | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          kitchen_status?: string | null
          order_type?: string | null
          paid_amount?: number | null
          payment_details?: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"]
          payment_status?: string | null
          prescription_image_url?: string | null
          provider_id?: string | null
          round_off?: number | null
          service_status?: string | null
          status_updated_at?: string | null
          table_no?: string | null
          tax_summary?: Json | null
          total_amount: number
          total_tax?: number | null
          whatsapp_sent?: boolean | null
          whatsapp_sent_at?: string | null
        }
        Update: {
          additional_charges?: Json | null
          admin_id?: string | null
          bill_no?: string
          billing_type?: string | null
          branch_id?: string | null
          channel?: string
          created_at?: string
          created_by?: string
          customer_gstin?: string | null
          customer_mobile?: string | null
          customer_phone?: string | null
          date?: string
          discount?: number | null
          doctor_name?: string | null
          due_amount?: number | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          kitchen_status?: string | null
          order_type?: string | null
          paid_amount?: number | null
          payment_details?: Json | null
          payment_mode?: Database["public"]["Enums"]["payment_method"]
          payment_status?: string | null
          prescription_image_url?: string | null
          provider_id?: string | null
          round_off?: number | null
          service_status?: string | null
          status_updated_at?: string | null
          table_no?: string | null
          tax_summary?: Json | null
          total_amount?: number
          total_tax?: number | null
          whatsapp_sent?: boolean | null
          whatsapp_sent_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bills_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bills_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_bills_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bills_archive: {
        Row: {
          additional_charges: Json | null
          admin_id: string | null
          archive_updated_at: string
          archived_at: string
          bill_no: string
          billing_type: string | null
          branch_id: string | null
          channel: string
          created_at: string
          created_by: string
          customer_gstin: string | null
          customer_mobile: string | null
          customer_phone: string | null
          date: string
          discount: number | null
          doctor_name: string | null
          due_amount: number | null
          eta_minutes: number | null
          eta_updated_at: string | null
          id: string
          is_deleted: boolean | null
          is_edited: boolean | null
          kitchen_status: string | null
          order_type: string | null
          paid_amount: number | null
          payment_details: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"]
          payment_status: string | null
          prescription_image_url: string | null
          provider_id: string | null
          round_off: number | null
          service_status: string | null
          status_updated_at: string | null
          table_no: string | null
          tax_summary: Json | null
          total_amount: number
          total_tax: number | null
          whatsapp_sent: boolean | null
          whatsapp_sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          additional_charges?: Json | null
          admin_id?: string | null
          archive_updated_at?: string
          archived_at?: string
          bill_no: string
          billing_type?: string | null
          branch_id?: string | null
          channel?: string
          created_at?: string
          created_by: string
          customer_gstin?: string | null
          customer_mobile?: string | null
          customer_phone?: string | null
          date?: string
          discount?: number | null
          doctor_name?: string | null
          due_amount?: number | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          kitchen_status?: string | null
          order_type?: string | null
          paid_amount?: number | null
          payment_details?: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"]
          payment_status?: string | null
          prescription_image_url?: string | null
          provider_id?: string | null
          round_off?: number | null
          service_status?: string | null
          status_updated_at?: string | null
          table_no?: string | null
          tax_summary?: Json | null
          total_amount: number
          total_tax?: number | null
          whatsapp_sent?: boolean | null
          whatsapp_sent_at?: string | null
        }
        Update: {
          additional_charges?: Json | null
          admin_id?: string | null
          archive_updated_at?: string
          archived_at?: string
          bill_no?: string
          billing_type?: string | null
          branch_id?: string | null
          channel?: string
          created_at?: string
          created_by?: string
          customer_gstin?: string | null
          customer_mobile?: string | null
          customer_phone?: string | null
          date?: string
          discount?: number | null
          doctor_name?: string | null
          due_amount?: number | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          kitchen_status?: string | null
          order_type?: string | null
          paid_amount?: number | null
          payment_details?: Json | null
          payment_mode?: Database["public"]["Enums"]["payment_method"]
          payment_status?: string | null
          prescription_image_url?: string | null
          provider_id?: string | null
          round_off?: number | null
          service_status?: string | null
          status_updated_at?: string | null
          table_no?: string | null
          tax_summary?: Json | null
          total_amount?: number
          total_tax?: number | null
          whatsapp_sent?: boolean | null
          whatsapp_sent_at?: string | null
        }
        Relationships: []
      }
      bills_archive_202511: {
        Row: {
          additional_charges: Json | null
          admin_id: string | null
          archive_updated_at: string
          archived_at: string
          bill_no: string
          billing_type: string | null
          branch_id: string | null
          channel: string
          created_at: string
          created_by: string
          customer_gstin: string | null
          customer_mobile: string | null
          customer_phone: string | null
          date: string
          discount: number | null
          doctor_name: string | null
          due_amount: number | null
          eta_minutes: number | null
          eta_updated_at: string | null
          id: string
          is_deleted: boolean | null
          is_edited: boolean | null
          kitchen_status: string | null
          order_type: string | null
          paid_amount: number | null
          payment_details: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"]
          payment_status: string | null
          prescription_image_url: string | null
          provider_id: string | null
          round_off: number | null
          service_status: string | null
          status_updated_at: string | null
          table_no: string | null
          tax_summary: Json | null
          total_amount: number
          total_tax: number | null
          whatsapp_sent: boolean | null
          whatsapp_sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          additional_charges?: Json | null
          admin_id?: string | null
          archive_updated_at?: string
          archived_at?: string
          bill_no: string
          billing_type?: string | null
          branch_id?: string | null
          channel?: string
          created_at?: string
          created_by: string
          customer_gstin?: string | null
          customer_mobile?: string | null
          customer_phone?: string | null
          date?: string
          discount?: number | null
          doctor_name?: string | null
          due_amount?: number | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          kitchen_status?: string | null
          order_type?: string | null
          paid_amount?: number | null
          payment_details?: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"]
          payment_status?: string | null
          prescription_image_url?: string | null
          provider_id?: string | null
          round_off?: number | null
          service_status?: string | null
          status_updated_at?: string | null
          table_no?: string | null
          tax_summary?: Json | null
          total_amount: number
          total_tax?: number | null
          whatsapp_sent?: boolean | null
          whatsapp_sent_at?: string | null
        }
        Update: {
          additional_charges?: Json | null
          admin_id?: string | null
          archive_updated_at?: string
          archived_at?: string
          bill_no?: string
          billing_type?: string | null
          branch_id?: string | null
          channel?: string
          created_at?: string
          created_by?: string
          customer_gstin?: string | null
          customer_mobile?: string | null
          customer_phone?: string | null
          date?: string
          discount?: number | null
          doctor_name?: string | null
          due_amount?: number | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          kitchen_status?: string | null
          order_type?: string | null
          paid_amount?: number | null
          payment_details?: Json | null
          payment_mode?: Database["public"]["Enums"]["payment_method"]
          payment_status?: string | null
          prescription_image_url?: string | null
          provider_id?: string | null
          round_off?: number | null
          service_status?: string | null
          status_updated_at?: string | null
          table_no?: string | null
          tax_summary?: Json | null
          total_amount?: number
          total_tax?: number | null
          whatsapp_sent?: boolean | null
          whatsapp_sent_at?: string | null
        }
        Relationships: []
      }
      bills_archive_202512: {
        Row: {
          additional_charges: Json | null
          admin_id: string | null
          archive_updated_at: string
          archived_at: string
          bill_no: string
          billing_type: string | null
          branch_id: string | null
          channel: string
          created_at: string
          created_by: string
          customer_gstin: string | null
          customer_mobile: string | null
          customer_phone: string | null
          date: string
          discount: number | null
          doctor_name: string | null
          due_amount: number | null
          eta_minutes: number | null
          eta_updated_at: string | null
          id: string
          is_deleted: boolean | null
          is_edited: boolean | null
          kitchen_status: string | null
          order_type: string | null
          paid_amount: number | null
          payment_details: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"]
          payment_status: string | null
          prescription_image_url: string | null
          provider_id: string | null
          round_off: number | null
          service_status: string | null
          status_updated_at: string | null
          table_no: string | null
          tax_summary: Json | null
          total_amount: number
          total_tax: number | null
          whatsapp_sent: boolean | null
          whatsapp_sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          additional_charges?: Json | null
          admin_id?: string | null
          archive_updated_at?: string
          archived_at?: string
          bill_no: string
          billing_type?: string | null
          branch_id?: string | null
          channel?: string
          created_at?: string
          created_by: string
          customer_gstin?: string | null
          customer_mobile?: string | null
          customer_phone?: string | null
          date?: string
          discount?: number | null
          doctor_name?: string | null
          due_amount?: number | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          kitchen_status?: string | null
          order_type?: string | null
          paid_amount?: number | null
          payment_details?: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"]
          payment_status?: string | null
          prescription_image_url?: string | null
          provider_id?: string | null
          round_off?: number | null
          service_status?: string | null
          status_updated_at?: string | null
          table_no?: string | null
          tax_summary?: Json | null
          total_amount: number
          total_tax?: number | null
          whatsapp_sent?: boolean | null
          whatsapp_sent_at?: string | null
        }
        Update: {
          additional_charges?: Json | null
          admin_id?: string | null
          archive_updated_at?: string
          archived_at?: string
          bill_no?: string
          billing_type?: string | null
          branch_id?: string | null
          channel?: string
          created_at?: string
          created_by?: string
          customer_gstin?: string | null
          customer_mobile?: string | null
          customer_phone?: string | null
          date?: string
          discount?: number | null
          doctor_name?: string | null
          due_amount?: number | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          kitchen_status?: string | null
          order_type?: string | null
          paid_amount?: number | null
          payment_details?: Json | null
          payment_mode?: Database["public"]["Enums"]["payment_method"]
          payment_status?: string | null
          prescription_image_url?: string | null
          provider_id?: string | null
          round_off?: number | null
          service_status?: string | null
          status_updated_at?: string | null
          table_no?: string | null
          tax_summary?: Json | null
          total_amount?: number
          total_tax?: number | null
          whatsapp_sent?: boolean | null
          whatsapp_sent_at?: string | null
        }
        Relationships: []
      }
      bills_archive_202601: {
        Row: {
          additional_charges: Json | null
          admin_id: string | null
          archive_updated_at: string
          archived_at: string
          bill_no: string
          billing_type: string | null
          branch_id: string | null
          channel: string
          created_at: string
          created_by: string
          customer_gstin: string | null
          customer_mobile: string | null
          customer_phone: string | null
          date: string
          discount: number | null
          doctor_name: string | null
          due_amount: number | null
          eta_minutes: number | null
          eta_updated_at: string | null
          id: string
          is_deleted: boolean | null
          is_edited: boolean | null
          kitchen_status: string | null
          order_type: string | null
          paid_amount: number | null
          payment_details: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"]
          payment_status: string | null
          prescription_image_url: string | null
          provider_id: string | null
          round_off: number | null
          service_status: string | null
          status_updated_at: string | null
          table_no: string | null
          tax_summary: Json | null
          total_amount: number
          total_tax: number | null
          whatsapp_sent: boolean | null
          whatsapp_sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          additional_charges?: Json | null
          admin_id?: string | null
          archive_updated_at?: string
          archived_at?: string
          bill_no: string
          billing_type?: string | null
          branch_id?: string | null
          channel?: string
          created_at?: string
          created_by: string
          customer_gstin?: string | null
          customer_mobile?: string | null
          customer_phone?: string | null
          date?: string
          discount?: number | null
          doctor_name?: string | null
          due_amount?: number | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          kitchen_status?: string | null
          order_type?: string | null
          paid_amount?: number | null
          payment_details?: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"]
          payment_status?: string | null
          prescription_image_url?: string | null
          provider_id?: string | null
          round_off?: number | null
          service_status?: string | null
          status_updated_at?: string | null
          table_no?: string | null
          tax_summary?: Json | null
          total_amount: number
          total_tax?: number | null
          whatsapp_sent?: boolean | null
          whatsapp_sent_at?: string | null
        }
        Update: {
          additional_charges?: Json | null
          admin_id?: string | null
          archive_updated_at?: string
          archived_at?: string
          bill_no?: string
          billing_type?: string | null
          branch_id?: string | null
          channel?: string
          created_at?: string
          created_by?: string
          customer_gstin?: string | null
          customer_mobile?: string | null
          customer_phone?: string | null
          date?: string
          discount?: number | null
          doctor_name?: string | null
          due_amount?: number | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          kitchen_status?: string | null
          order_type?: string | null
          paid_amount?: number | null
          payment_details?: Json | null
          payment_mode?: Database["public"]["Enums"]["payment_method"]
          payment_status?: string | null
          prescription_image_url?: string | null
          provider_id?: string | null
          round_off?: number | null
          service_status?: string | null
          status_updated_at?: string | null
          table_no?: string | null
          tax_summary?: Json | null
          total_amount?: number
          total_tax?: number | null
          whatsapp_sent?: boolean | null
          whatsapp_sent_at?: string | null
        }
        Relationships: []
      }
      bills_archive_202602: {
        Row: {
          additional_charges: Json | null
          admin_id: string | null
          archive_updated_at: string
          archived_at: string
          bill_no: string
          billing_type: string | null
          branch_id: string | null
          channel: string
          created_at: string
          created_by: string
          customer_gstin: string | null
          customer_mobile: string | null
          customer_phone: string | null
          date: string
          discount: number | null
          doctor_name: string | null
          due_amount: number | null
          eta_minutes: number | null
          eta_updated_at: string | null
          id: string
          is_deleted: boolean | null
          is_edited: boolean | null
          kitchen_status: string | null
          order_type: string | null
          paid_amount: number | null
          payment_details: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"]
          payment_status: string | null
          prescription_image_url: string | null
          provider_id: string | null
          round_off: number | null
          service_status: string | null
          status_updated_at: string | null
          table_no: string | null
          tax_summary: Json | null
          total_amount: number
          total_tax: number | null
          whatsapp_sent: boolean | null
          whatsapp_sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          additional_charges?: Json | null
          admin_id?: string | null
          archive_updated_at?: string
          archived_at?: string
          bill_no: string
          billing_type?: string | null
          branch_id?: string | null
          channel?: string
          created_at?: string
          created_by: string
          customer_gstin?: string | null
          customer_mobile?: string | null
          customer_phone?: string | null
          date?: string
          discount?: number | null
          doctor_name?: string | null
          due_amount?: number | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          kitchen_status?: string | null
          order_type?: string | null
          paid_amount?: number | null
          payment_details?: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"]
          payment_status?: string | null
          prescription_image_url?: string | null
          provider_id?: string | null
          round_off?: number | null
          service_status?: string | null
          status_updated_at?: string | null
          table_no?: string | null
          tax_summary?: Json | null
          total_amount: number
          total_tax?: number | null
          whatsapp_sent?: boolean | null
          whatsapp_sent_at?: string | null
        }
        Update: {
          additional_charges?: Json | null
          admin_id?: string | null
          archive_updated_at?: string
          archived_at?: string
          bill_no?: string
          billing_type?: string | null
          branch_id?: string | null
          channel?: string
          created_at?: string
          created_by?: string
          customer_gstin?: string | null
          customer_mobile?: string | null
          customer_phone?: string | null
          date?: string
          discount?: number | null
          doctor_name?: string | null
          due_amount?: number | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          kitchen_status?: string | null
          order_type?: string | null
          paid_amount?: number | null
          payment_details?: Json | null
          payment_mode?: Database["public"]["Enums"]["payment_method"]
          payment_status?: string | null
          prescription_image_url?: string | null
          provider_id?: string | null
          round_off?: number | null
          service_status?: string | null
          status_updated_at?: string | null
          table_no?: string | null
          tax_summary?: Json | null
          total_amount?: number
          total_tax?: number | null
          whatsapp_sent?: boolean | null
          whatsapp_sent_at?: string | null
        }
        Relationships: []
      }
      bills_archive_202603: {
        Row: {
          additional_charges: Json | null
          admin_id: string | null
          archive_updated_at: string
          archived_at: string
          bill_no: string
          billing_type: string | null
          branch_id: string | null
          channel: string
          created_at: string
          created_by: string
          customer_gstin: string | null
          customer_mobile: string | null
          customer_phone: string | null
          date: string
          discount: number | null
          doctor_name: string | null
          due_amount: number | null
          eta_minutes: number | null
          eta_updated_at: string | null
          id: string
          is_deleted: boolean | null
          is_edited: boolean | null
          kitchen_status: string | null
          order_type: string | null
          paid_amount: number | null
          payment_details: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"]
          payment_status: string | null
          prescription_image_url: string | null
          provider_id: string | null
          round_off: number | null
          service_status: string | null
          status_updated_at: string | null
          table_no: string | null
          tax_summary: Json | null
          total_amount: number
          total_tax: number | null
          whatsapp_sent: boolean | null
          whatsapp_sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          additional_charges?: Json | null
          admin_id?: string | null
          archive_updated_at?: string
          archived_at?: string
          bill_no: string
          billing_type?: string | null
          branch_id?: string | null
          channel?: string
          created_at?: string
          created_by: string
          customer_gstin?: string | null
          customer_mobile?: string | null
          customer_phone?: string | null
          date?: string
          discount?: number | null
          doctor_name?: string | null
          due_amount?: number | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          kitchen_status?: string | null
          order_type?: string | null
          paid_amount?: number | null
          payment_details?: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"]
          payment_status?: string | null
          prescription_image_url?: string | null
          provider_id?: string | null
          round_off?: number | null
          service_status?: string | null
          status_updated_at?: string | null
          table_no?: string | null
          tax_summary?: Json | null
          total_amount: number
          total_tax?: number | null
          whatsapp_sent?: boolean | null
          whatsapp_sent_at?: string | null
        }
        Update: {
          additional_charges?: Json | null
          admin_id?: string | null
          archive_updated_at?: string
          archived_at?: string
          bill_no?: string
          billing_type?: string | null
          branch_id?: string | null
          channel?: string
          created_at?: string
          created_by?: string
          customer_gstin?: string | null
          customer_mobile?: string | null
          customer_phone?: string | null
          date?: string
          discount?: number | null
          doctor_name?: string | null
          due_amount?: number | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          kitchen_status?: string | null
          order_type?: string | null
          paid_amount?: number | null
          payment_details?: Json | null
          payment_mode?: Database["public"]["Enums"]["payment_method"]
          payment_status?: string | null
          prescription_image_url?: string | null
          provider_id?: string | null
          round_off?: number | null
          service_status?: string | null
          status_updated_at?: string | null
          table_no?: string | null
          tax_summary?: Json | null
          total_amount?: number
          total_tax?: number | null
          whatsapp_sent?: boolean | null
          whatsapp_sent_at?: string | null
        }
        Relationships: []
      }
      bills_archive_202604: {
        Row: {
          additional_charges: Json | null
          admin_id: string | null
          archive_updated_at: string
          archived_at: string
          bill_no: string
          billing_type: string | null
          branch_id: string | null
          channel: string
          created_at: string
          created_by: string
          customer_gstin: string | null
          customer_mobile: string | null
          customer_phone: string | null
          date: string
          discount: number | null
          doctor_name: string | null
          due_amount: number | null
          eta_minutes: number | null
          eta_updated_at: string | null
          id: string
          is_deleted: boolean | null
          is_edited: boolean | null
          kitchen_status: string | null
          order_type: string | null
          paid_amount: number | null
          payment_details: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"]
          payment_status: string | null
          prescription_image_url: string | null
          provider_id: string | null
          round_off: number | null
          service_status: string | null
          status_updated_at: string | null
          table_no: string | null
          tax_summary: Json | null
          total_amount: number
          total_tax: number | null
          whatsapp_sent: boolean | null
          whatsapp_sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          additional_charges?: Json | null
          admin_id?: string | null
          archive_updated_at?: string
          archived_at?: string
          bill_no: string
          billing_type?: string | null
          branch_id?: string | null
          channel?: string
          created_at?: string
          created_by: string
          customer_gstin?: string | null
          customer_mobile?: string | null
          customer_phone?: string | null
          date?: string
          discount?: number | null
          doctor_name?: string | null
          due_amount?: number | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          kitchen_status?: string | null
          order_type?: string | null
          paid_amount?: number | null
          payment_details?: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"]
          payment_status?: string | null
          prescription_image_url?: string | null
          provider_id?: string | null
          round_off?: number | null
          service_status?: string | null
          status_updated_at?: string | null
          table_no?: string | null
          tax_summary?: Json | null
          total_amount: number
          total_tax?: number | null
          whatsapp_sent?: boolean | null
          whatsapp_sent_at?: string | null
        }
        Update: {
          additional_charges?: Json | null
          admin_id?: string | null
          archive_updated_at?: string
          archived_at?: string
          bill_no?: string
          billing_type?: string | null
          branch_id?: string | null
          channel?: string
          created_at?: string
          created_by?: string
          customer_gstin?: string | null
          customer_mobile?: string | null
          customer_phone?: string | null
          date?: string
          discount?: number | null
          doctor_name?: string | null
          due_amount?: number | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          kitchen_status?: string | null
          order_type?: string | null
          paid_amount?: number | null
          payment_details?: Json | null
          payment_mode?: Database["public"]["Enums"]["payment_method"]
          payment_status?: string | null
          prescription_image_url?: string | null
          provider_id?: string | null
          round_off?: number | null
          service_status?: string | null
          status_updated_at?: string | null
          table_no?: string | null
          tax_summary?: Json | null
          total_amount?: number
          total_tax?: number | null
          whatsapp_sent?: boolean | null
          whatsapp_sent_at?: string | null
        }
        Relationships: []
      }
      bills_archive_202605: {
        Row: {
          additional_charges: Json | null
          admin_id: string | null
          archive_updated_at: string
          archived_at: string
          bill_no: string
          billing_type: string | null
          branch_id: string | null
          channel: string
          created_at: string
          created_by: string
          customer_gstin: string | null
          customer_mobile: string | null
          customer_phone: string | null
          date: string
          discount: number | null
          doctor_name: string | null
          due_amount: number | null
          eta_minutes: number | null
          eta_updated_at: string | null
          id: string
          is_deleted: boolean | null
          is_edited: boolean | null
          kitchen_status: string | null
          order_type: string | null
          paid_amount: number | null
          payment_details: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"]
          payment_status: string | null
          prescription_image_url: string | null
          provider_id: string | null
          round_off: number | null
          service_status: string | null
          status_updated_at: string | null
          table_no: string | null
          tax_summary: Json | null
          total_amount: number
          total_tax: number | null
          whatsapp_sent: boolean | null
          whatsapp_sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          additional_charges?: Json | null
          admin_id?: string | null
          archive_updated_at?: string
          archived_at?: string
          bill_no: string
          billing_type?: string | null
          branch_id?: string | null
          channel?: string
          created_at?: string
          created_by: string
          customer_gstin?: string | null
          customer_mobile?: string | null
          customer_phone?: string | null
          date?: string
          discount?: number | null
          doctor_name?: string | null
          due_amount?: number | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          kitchen_status?: string | null
          order_type?: string | null
          paid_amount?: number | null
          payment_details?: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"]
          payment_status?: string | null
          prescription_image_url?: string | null
          provider_id?: string | null
          round_off?: number | null
          service_status?: string | null
          status_updated_at?: string | null
          table_no?: string | null
          tax_summary?: Json | null
          total_amount: number
          total_tax?: number | null
          whatsapp_sent?: boolean | null
          whatsapp_sent_at?: string | null
        }
        Update: {
          additional_charges?: Json | null
          admin_id?: string | null
          archive_updated_at?: string
          archived_at?: string
          bill_no?: string
          billing_type?: string | null
          branch_id?: string | null
          channel?: string
          created_at?: string
          created_by?: string
          customer_gstin?: string | null
          customer_mobile?: string | null
          customer_phone?: string | null
          date?: string
          discount?: number | null
          doctor_name?: string | null
          due_amount?: number | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          kitchen_status?: string | null
          order_type?: string | null
          paid_amount?: number | null
          payment_details?: Json | null
          payment_mode?: Database["public"]["Enums"]["payment_method"]
          payment_status?: string | null
          prescription_image_url?: string | null
          provider_id?: string | null
          round_off?: number | null
          service_status?: string | null
          status_updated_at?: string | null
          table_no?: string | null
          tax_summary?: Json | null
          total_amount?: number
          total_tax?: number | null
          whatsapp_sent?: boolean | null
          whatsapp_sent_at?: string | null
        }
        Relationships: []
      }
      bills_archive_202606: {
        Row: {
          additional_charges: Json | null
          admin_id: string | null
          archive_updated_at: string
          archived_at: string
          bill_no: string
          billing_type: string | null
          branch_id: string | null
          channel: string
          created_at: string
          created_by: string
          customer_gstin: string | null
          customer_mobile: string | null
          customer_phone: string | null
          date: string
          discount: number | null
          doctor_name: string | null
          due_amount: number | null
          eta_minutes: number | null
          eta_updated_at: string | null
          id: string
          is_deleted: boolean | null
          is_edited: boolean | null
          kitchen_status: string | null
          order_type: string | null
          paid_amount: number | null
          payment_details: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"]
          payment_status: string | null
          prescription_image_url: string | null
          provider_id: string | null
          round_off: number | null
          service_status: string | null
          status_updated_at: string | null
          table_no: string | null
          tax_summary: Json | null
          total_amount: number
          total_tax: number | null
          whatsapp_sent: boolean | null
          whatsapp_sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          additional_charges?: Json | null
          admin_id?: string | null
          archive_updated_at?: string
          archived_at?: string
          bill_no: string
          billing_type?: string | null
          branch_id?: string | null
          channel?: string
          created_at?: string
          created_by: string
          customer_gstin?: string | null
          customer_mobile?: string | null
          customer_phone?: string | null
          date?: string
          discount?: number | null
          doctor_name?: string | null
          due_amount?: number | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          kitchen_status?: string | null
          order_type?: string | null
          paid_amount?: number | null
          payment_details?: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"]
          payment_status?: string | null
          prescription_image_url?: string | null
          provider_id?: string | null
          round_off?: number | null
          service_status?: string | null
          status_updated_at?: string | null
          table_no?: string | null
          tax_summary?: Json | null
          total_amount: number
          total_tax?: number | null
          whatsapp_sent?: boolean | null
          whatsapp_sent_at?: string | null
        }
        Update: {
          additional_charges?: Json | null
          admin_id?: string | null
          archive_updated_at?: string
          archived_at?: string
          bill_no?: string
          billing_type?: string | null
          branch_id?: string | null
          channel?: string
          created_at?: string
          created_by?: string
          customer_gstin?: string | null
          customer_mobile?: string | null
          customer_phone?: string | null
          date?: string
          discount?: number | null
          doctor_name?: string | null
          due_amount?: number | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          kitchen_status?: string | null
          order_type?: string | null
          paid_amount?: number | null
          payment_details?: Json | null
          payment_mode?: Database["public"]["Enums"]["payment_method"]
          payment_status?: string | null
          prescription_image_url?: string | null
          provider_id?: string | null
          round_off?: number | null
          service_status?: string | null
          status_updated_at?: string | null
          table_no?: string | null
          tax_summary?: Json | null
          total_amount?: number
          total_tax?: number | null
          whatsapp_sent?: boolean | null
          whatsapp_sent_at?: string | null
        }
        Relationships: []
      }
      bills_archive_202607: {
        Row: {
          additional_charges: Json | null
          admin_id: string | null
          archive_updated_at: string
          archived_at: string
          bill_no: string
          billing_type: string | null
          branch_id: string | null
          channel: string
          created_at: string
          created_by: string
          customer_gstin: string | null
          customer_mobile: string | null
          customer_phone: string | null
          date: string
          discount: number | null
          doctor_name: string | null
          due_amount: number | null
          eta_minutes: number | null
          eta_updated_at: string | null
          id: string
          is_deleted: boolean | null
          is_edited: boolean | null
          kitchen_status: string | null
          order_type: string | null
          paid_amount: number | null
          payment_details: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"]
          payment_status: string | null
          prescription_image_url: string | null
          provider_id: string | null
          round_off: number | null
          service_status: string | null
          status_updated_at: string | null
          table_no: string | null
          tax_summary: Json | null
          total_amount: number
          total_tax: number | null
          whatsapp_sent: boolean | null
          whatsapp_sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          additional_charges?: Json | null
          admin_id?: string | null
          archive_updated_at?: string
          archived_at?: string
          bill_no: string
          billing_type?: string | null
          branch_id?: string | null
          channel?: string
          created_at?: string
          created_by: string
          customer_gstin?: string | null
          customer_mobile?: string | null
          customer_phone?: string | null
          date?: string
          discount?: number | null
          doctor_name?: string | null
          due_amount?: number | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          kitchen_status?: string | null
          order_type?: string | null
          paid_amount?: number | null
          payment_details?: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"]
          payment_status?: string | null
          prescription_image_url?: string | null
          provider_id?: string | null
          round_off?: number | null
          service_status?: string | null
          status_updated_at?: string | null
          table_no?: string | null
          tax_summary?: Json | null
          total_amount: number
          total_tax?: number | null
          whatsapp_sent?: boolean | null
          whatsapp_sent_at?: string | null
        }
        Update: {
          additional_charges?: Json | null
          admin_id?: string | null
          archive_updated_at?: string
          archived_at?: string
          bill_no?: string
          billing_type?: string | null
          branch_id?: string | null
          channel?: string
          created_at?: string
          created_by?: string
          customer_gstin?: string | null
          customer_mobile?: string | null
          customer_phone?: string | null
          date?: string
          discount?: number | null
          doctor_name?: string | null
          due_amount?: number | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          kitchen_status?: string | null
          order_type?: string | null
          paid_amount?: number | null
          payment_details?: Json | null
          payment_mode?: Database["public"]["Enums"]["payment_method"]
          payment_status?: string | null
          prescription_image_url?: string | null
          provider_id?: string | null
          round_off?: number | null
          service_status?: string | null
          status_updated_at?: string | null
          table_no?: string | null
          tax_summary?: Json | null
          total_amount?: number
          total_tax?: number | null
          whatsapp_sent?: boolean | null
          whatsapp_sent_at?: string | null
        }
        Relationships: []
      }
      bills_archive_202608: {
        Row: {
          additional_charges: Json | null
          admin_id: string | null
          archive_updated_at: string
          archived_at: string
          bill_no: string
          billing_type: string | null
          branch_id: string | null
          channel: string
          created_at: string
          created_by: string
          customer_gstin: string | null
          customer_mobile: string | null
          customer_phone: string | null
          date: string
          discount: number | null
          doctor_name: string | null
          due_amount: number | null
          eta_minutes: number | null
          eta_updated_at: string | null
          id: string
          is_deleted: boolean | null
          is_edited: boolean | null
          kitchen_status: string | null
          order_type: string | null
          paid_amount: number | null
          payment_details: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"]
          payment_status: string | null
          prescription_image_url: string | null
          provider_id: string | null
          round_off: number | null
          service_status: string | null
          status_updated_at: string | null
          table_no: string | null
          tax_summary: Json | null
          total_amount: number
          total_tax: number | null
          whatsapp_sent: boolean | null
          whatsapp_sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          additional_charges?: Json | null
          admin_id?: string | null
          archive_updated_at?: string
          archived_at?: string
          bill_no: string
          billing_type?: string | null
          branch_id?: string | null
          channel?: string
          created_at?: string
          created_by: string
          customer_gstin?: string | null
          customer_mobile?: string | null
          customer_phone?: string | null
          date?: string
          discount?: number | null
          doctor_name?: string | null
          due_amount?: number | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          kitchen_status?: string | null
          order_type?: string | null
          paid_amount?: number | null
          payment_details?: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"]
          payment_status?: string | null
          prescription_image_url?: string | null
          provider_id?: string | null
          round_off?: number | null
          service_status?: string | null
          status_updated_at?: string | null
          table_no?: string | null
          tax_summary?: Json | null
          total_amount: number
          total_tax?: number | null
          whatsapp_sent?: boolean | null
          whatsapp_sent_at?: string | null
        }
        Update: {
          additional_charges?: Json | null
          admin_id?: string | null
          archive_updated_at?: string
          archived_at?: string
          bill_no?: string
          billing_type?: string | null
          branch_id?: string | null
          channel?: string
          created_at?: string
          created_by?: string
          customer_gstin?: string | null
          customer_mobile?: string | null
          customer_phone?: string | null
          date?: string
          discount?: number | null
          doctor_name?: string | null
          due_amount?: number | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          kitchen_status?: string | null
          order_type?: string | null
          paid_amount?: number | null
          payment_details?: Json | null
          payment_mode?: Database["public"]["Enums"]["payment_method"]
          payment_status?: string | null
          prescription_image_url?: string | null
          provider_id?: string | null
          round_off?: number | null
          service_status?: string | null
          status_updated_at?: string | null
          table_no?: string | null
          tax_summary?: Json | null
          total_amount?: number
          total_tax?: number | null
          whatsapp_sent?: boolean | null
          whatsapp_sent_at?: string | null
        }
        Relationships: []
      }
      bills_archive_202609: {
        Row: {
          additional_charges: Json | null
          admin_id: string | null
          archive_updated_at: string
          archived_at: string
          bill_no: string
          billing_type: string | null
          branch_id: string | null
          channel: string
          created_at: string
          created_by: string
          customer_gstin: string | null
          customer_mobile: string | null
          customer_phone: string | null
          date: string
          discount: number | null
          doctor_name: string | null
          due_amount: number | null
          eta_minutes: number | null
          eta_updated_at: string | null
          id: string
          is_deleted: boolean | null
          is_edited: boolean | null
          kitchen_status: string | null
          order_type: string | null
          paid_amount: number | null
          payment_details: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"]
          payment_status: string | null
          prescription_image_url: string | null
          provider_id: string | null
          round_off: number | null
          service_status: string | null
          status_updated_at: string | null
          table_no: string | null
          tax_summary: Json | null
          total_amount: number
          total_tax: number | null
          whatsapp_sent: boolean | null
          whatsapp_sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          additional_charges?: Json | null
          admin_id?: string | null
          archive_updated_at?: string
          archived_at?: string
          bill_no: string
          billing_type?: string | null
          branch_id?: string | null
          channel?: string
          created_at?: string
          created_by: string
          customer_gstin?: string | null
          customer_mobile?: string | null
          customer_phone?: string | null
          date?: string
          discount?: number | null
          doctor_name?: string | null
          due_amount?: number | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          kitchen_status?: string | null
          order_type?: string | null
          paid_amount?: number | null
          payment_details?: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"]
          payment_status?: string | null
          prescription_image_url?: string | null
          provider_id?: string | null
          round_off?: number | null
          service_status?: string | null
          status_updated_at?: string | null
          table_no?: string | null
          tax_summary?: Json | null
          total_amount: number
          total_tax?: number | null
          whatsapp_sent?: boolean | null
          whatsapp_sent_at?: string | null
        }
        Update: {
          additional_charges?: Json | null
          admin_id?: string | null
          archive_updated_at?: string
          archived_at?: string
          bill_no?: string
          billing_type?: string | null
          branch_id?: string | null
          channel?: string
          created_at?: string
          created_by?: string
          customer_gstin?: string | null
          customer_mobile?: string | null
          customer_phone?: string | null
          date?: string
          discount?: number | null
          doctor_name?: string | null
          due_amount?: number | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          kitchen_status?: string | null
          order_type?: string | null
          paid_amount?: number | null
          payment_details?: Json | null
          payment_mode?: Database["public"]["Enums"]["payment_method"]
          payment_status?: string | null
          prescription_image_url?: string | null
          provider_id?: string | null
          round_off?: number | null
          service_status?: string | null
          status_updated_at?: string | null
          table_no?: string | null
          tax_summary?: Json | null
          total_amount?: number
          total_tax?: number | null
          whatsapp_sent?: boolean | null
          whatsapp_sent_at?: string | null
        }
        Relationships: []
      }
      bills_archive_202610: {
        Row: {
          additional_charges: Json | null
          admin_id: string | null
          archive_updated_at: string
          archived_at: string
          bill_no: string
          billing_type: string | null
          branch_id: string | null
          channel: string
          created_at: string
          created_by: string
          customer_gstin: string | null
          customer_mobile: string | null
          customer_phone: string | null
          date: string
          discount: number | null
          doctor_name: string | null
          due_amount: number | null
          eta_minutes: number | null
          eta_updated_at: string | null
          id: string
          is_deleted: boolean | null
          is_edited: boolean | null
          kitchen_status: string | null
          order_type: string | null
          paid_amount: number | null
          payment_details: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"]
          payment_status: string | null
          prescription_image_url: string | null
          provider_id: string | null
          round_off: number | null
          service_status: string | null
          status_updated_at: string | null
          table_no: string | null
          tax_summary: Json | null
          total_amount: number
          total_tax: number | null
          whatsapp_sent: boolean | null
          whatsapp_sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          additional_charges?: Json | null
          admin_id?: string | null
          archive_updated_at?: string
          archived_at?: string
          bill_no: string
          billing_type?: string | null
          branch_id?: string | null
          channel?: string
          created_at?: string
          created_by: string
          customer_gstin?: string | null
          customer_mobile?: string | null
          customer_phone?: string | null
          date?: string
          discount?: number | null
          doctor_name?: string | null
          due_amount?: number | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          kitchen_status?: string | null
          order_type?: string | null
          paid_amount?: number | null
          payment_details?: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"]
          payment_status?: string | null
          prescription_image_url?: string | null
          provider_id?: string | null
          round_off?: number | null
          service_status?: string | null
          status_updated_at?: string | null
          table_no?: string | null
          tax_summary?: Json | null
          total_amount: number
          total_tax?: number | null
          whatsapp_sent?: boolean | null
          whatsapp_sent_at?: string | null
        }
        Update: {
          additional_charges?: Json | null
          admin_id?: string | null
          archive_updated_at?: string
          archived_at?: string
          bill_no?: string
          billing_type?: string | null
          branch_id?: string | null
          channel?: string
          created_at?: string
          created_by?: string
          customer_gstin?: string | null
          customer_mobile?: string | null
          customer_phone?: string | null
          date?: string
          discount?: number | null
          doctor_name?: string | null
          due_amount?: number | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          kitchen_status?: string | null
          order_type?: string | null
          paid_amount?: number | null
          payment_details?: Json | null
          payment_mode?: Database["public"]["Enums"]["payment_method"]
          payment_status?: string | null
          prescription_image_url?: string | null
          provider_id?: string | null
          round_off?: number | null
          service_status?: string | null
          status_updated_at?: string | null
          table_no?: string | null
          tax_summary?: Json | null
          total_amount?: number
          total_tax?: number | null
          whatsapp_sent?: boolean | null
          whatsapp_sent_at?: string | null
        }
        Relationships: []
      }
      bills_archive_202611: {
        Row: {
          additional_charges: Json | null
          admin_id: string | null
          archive_updated_at: string
          archived_at: string
          bill_no: string
          billing_type: string | null
          branch_id: string | null
          channel: string
          created_at: string
          created_by: string
          customer_gstin: string | null
          customer_mobile: string | null
          customer_phone: string | null
          date: string
          discount: number | null
          doctor_name: string | null
          due_amount: number | null
          eta_minutes: number | null
          eta_updated_at: string | null
          id: string
          is_deleted: boolean | null
          is_edited: boolean | null
          kitchen_status: string | null
          order_type: string | null
          paid_amount: number | null
          payment_details: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"]
          payment_status: string | null
          prescription_image_url: string | null
          provider_id: string | null
          round_off: number | null
          service_status: string | null
          status_updated_at: string | null
          table_no: string | null
          tax_summary: Json | null
          total_amount: number
          total_tax: number | null
          whatsapp_sent: boolean | null
          whatsapp_sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          additional_charges?: Json | null
          admin_id?: string | null
          archive_updated_at?: string
          archived_at?: string
          bill_no: string
          billing_type?: string | null
          branch_id?: string | null
          channel?: string
          created_at?: string
          created_by: string
          customer_gstin?: string | null
          customer_mobile?: string | null
          customer_phone?: string | null
          date?: string
          discount?: number | null
          doctor_name?: string | null
          due_amount?: number | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          kitchen_status?: string | null
          order_type?: string | null
          paid_amount?: number | null
          payment_details?: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"]
          payment_status?: string | null
          prescription_image_url?: string | null
          provider_id?: string | null
          round_off?: number | null
          service_status?: string | null
          status_updated_at?: string | null
          table_no?: string | null
          tax_summary?: Json | null
          total_amount: number
          total_tax?: number | null
          whatsapp_sent?: boolean | null
          whatsapp_sent_at?: string | null
        }
        Update: {
          additional_charges?: Json | null
          admin_id?: string | null
          archive_updated_at?: string
          archived_at?: string
          bill_no?: string
          billing_type?: string | null
          branch_id?: string | null
          channel?: string
          created_at?: string
          created_by?: string
          customer_gstin?: string | null
          customer_mobile?: string | null
          customer_phone?: string | null
          date?: string
          discount?: number | null
          doctor_name?: string | null
          due_amount?: number | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          kitchen_status?: string | null
          order_type?: string | null
          paid_amount?: number | null
          payment_details?: Json | null
          payment_mode?: Database["public"]["Enums"]["payment_method"]
          payment_status?: string | null
          prescription_image_url?: string | null
          provider_id?: string | null
          round_off?: number | null
          service_status?: string | null
          status_updated_at?: string | null
          table_no?: string | null
          tax_summary?: Json | null
          total_amount?: number
          total_tax?: number | null
          whatsapp_sent?: boolean | null
          whatsapp_sent_at?: string | null
        }
        Relationships: []
      }
      bills_archive_202612: {
        Row: {
          additional_charges: Json | null
          admin_id: string | null
          archive_updated_at: string
          archived_at: string
          bill_no: string
          billing_type: string | null
          branch_id: string | null
          channel: string
          created_at: string
          created_by: string
          customer_gstin: string | null
          customer_mobile: string | null
          customer_phone: string | null
          date: string
          discount: number | null
          doctor_name: string | null
          due_amount: number | null
          eta_minutes: number | null
          eta_updated_at: string | null
          id: string
          is_deleted: boolean | null
          is_edited: boolean | null
          kitchen_status: string | null
          order_type: string | null
          paid_amount: number | null
          payment_details: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"]
          payment_status: string | null
          prescription_image_url: string | null
          provider_id: string | null
          round_off: number | null
          service_status: string | null
          status_updated_at: string | null
          table_no: string | null
          tax_summary: Json | null
          total_amount: number
          total_tax: number | null
          whatsapp_sent: boolean | null
          whatsapp_sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          additional_charges?: Json | null
          admin_id?: string | null
          archive_updated_at?: string
          archived_at?: string
          bill_no: string
          billing_type?: string | null
          branch_id?: string | null
          channel?: string
          created_at?: string
          created_by: string
          customer_gstin?: string | null
          customer_mobile?: string | null
          customer_phone?: string | null
          date?: string
          discount?: number | null
          doctor_name?: string | null
          due_amount?: number | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          kitchen_status?: string | null
          order_type?: string | null
          paid_amount?: number | null
          payment_details?: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"]
          payment_status?: string | null
          prescription_image_url?: string | null
          provider_id?: string | null
          round_off?: number | null
          service_status?: string | null
          status_updated_at?: string | null
          table_no?: string | null
          tax_summary?: Json | null
          total_amount: number
          total_tax?: number | null
          whatsapp_sent?: boolean | null
          whatsapp_sent_at?: string | null
        }
        Update: {
          additional_charges?: Json | null
          admin_id?: string | null
          archive_updated_at?: string
          archived_at?: string
          bill_no?: string
          billing_type?: string | null
          branch_id?: string | null
          channel?: string
          created_at?: string
          created_by?: string
          customer_gstin?: string | null
          customer_mobile?: string | null
          customer_phone?: string | null
          date?: string
          discount?: number | null
          doctor_name?: string | null
          due_amount?: number | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          kitchen_status?: string | null
          order_type?: string | null
          paid_amount?: number | null
          payment_details?: Json | null
          payment_mode?: Database["public"]["Enums"]["payment_method"]
          payment_status?: string | null
          prescription_image_url?: string | null
          provider_id?: string | null
          round_off?: number | null
          service_status?: string | null
          status_updated_at?: string | null
          table_no?: string | null
          tax_summary?: Json | null
          total_amount?: number
          total_tax?: number | null
          whatsapp_sent?: boolean | null
          whatsapp_sent_at?: string | null
        }
        Relationships: []
      }
      bills_archive_202701: {
        Row: {
          additional_charges: Json | null
          admin_id: string | null
          archive_updated_at: string
          archived_at: string
          bill_no: string
          billing_type: string | null
          branch_id: string | null
          channel: string
          created_at: string
          created_by: string
          customer_gstin: string | null
          customer_mobile: string | null
          customer_phone: string | null
          date: string
          discount: number | null
          doctor_name: string | null
          due_amount: number | null
          eta_minutes: number | null
          eta_updated_at: string | null
          id: string
          is_deleted: boolean | null
          is_edited: boolean | null
          kitchen_status: string | null
          order_type: string | null
          paid_amount: number | null
          payment_details: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"]
          payment_status: string | null
          prescription_image_url: string | null
          provider_id: string | null
          round_off: number | null
          service_status: string | null
          status_updated_at: string | null
          table_no: string | null
          tax_summary: Json | null
          total_amount: number
          total_tax: number | null
          whatsapp_sent: boolean | null
          whatsapp_sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          additional_charges?: Json | null
          admin_id?: string | null
          archive_updated_at?: string
          archived_at?: string
          bill_no: string
          billing_type?: string | null
          branch_id?: string | null
          channel?: string
          created_at?: string
          created_by: string
          customer_gstin?: string | null
          customer_mobile?: string | null
          customer_phone?: string | null
          date?: string
          discount?: number | null
          doctor_name?: string | null
          due_amount?: number | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          kitchen_status?: string | null
          order_type?: string | null
          paid_amount?: number | null
          payment_details?: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"]
          payment_status?: string | null
          prescription_image_url?: string | null
          provider_id?: string | null
          round_off?: number | null
          service_status?: string | null
          status_updated_at?: string | null
          table_no?: string | null
          tax_summary?: Json | null
          total_amount: number
          total_tax?: number | null
          whatsapp_sent?: boolean | null
          whatsapp_sent_at?: string | null
        }
        Update: {
          additional_charges?: Json | null
          admin_id?: string | null
          archive_updated_at?: string
          archived_at?: string
          bill_no?: string
          billing_type?: string | null
          branch_id?: string | null
          channel?: string
          created_at?: string
          created_by?: string
          customer_gstin?: string | null
          customer_mobile?: string | null
          customer_phone?: string | null
          date?: string
          discount?: number | null
          doctor_name?: string | null
          due_amount?: number | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          kitchen_status?: string | null
          order_type?: string | null
          paid_amount?: number | null
          payment_details?: Json | null
          payment_mode?: Database["public"]["Enums"]["payment_method"]
          payment_status?: string | null
          prescription_image_url?: string | null
          provider_id?: string | null
          round_off?: number | null
          service_status?: string | null
          status_updated_at?: string | null
          table_no?: string | null
          tax_summary?: Json | null
          total_amount?: number
          total_tax?: number | null
          whatsapp_sent?: boolean | null
          whatsapp_sent_at?: string | null
        }
        Relationships: []
      }
      blocked_devices: {
        Row: {
          admin_id: string
          blocked_at: string | null
          branch_id: string
          device_id: string
          id: string
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          blocked_at?: string | null
          branch_id: string
          device_id: string
          id?: string
          reason?: string | null
        }
        Update: {
          admin_id?: string
          blocked_at?: string | null
          branch_id?: string
          device_id?: string
          id?: string
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "blocked_devices_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_blocked_devices_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bluetooth_settings: {
        Row: {
          auto_print: boolean
          branch_id: string | null
          created_at: string
          id: string
          is_enabled: boolean
          printer_name: string | null
          printer_type: string | null
          station_printer_map: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auto_print?: boolean
          branch_id?: string | null
          created_at?: string
          id?: string
          is_enabled?: boolean
          printer_name?: string | null
          printer_type?: string | null
          station_printer_map?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          auto_print?: boolean
          branch_id?: string | null
          created_at?: string
          id?: string
          is_enabled?: boolean
          printer_name?: string | null
          printer_type?: string | null
          station_printer_map?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      branches: {
        Row: {
          address: string | null
          admin_id: string
          code: string | null
          composition_rate: number | null
          contact_number: string | null
          created_at: string
          gst_enabled: boolean | null
          gstin: string | null
          id: string
          is_active: boolean | null
          is_composition_scheme: boolean | null
          is_default: boolean | null
          is_main: boolean
          logo_url: string | null
          menu_slug: string | null
          name: string
          shop_name: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          admin_id: string
          code?: string | null
          composition_rate?: number | null
          contact_number?: string | null
          created_at?: string
          gst_enabled?: boolean | null
          gstin?: string | null
          id?: string
          is_active?: boolean | null
          is_composition_scheme?: boolean | null
          is_default?: boolean | null
          is_main?: boolean
          logo_url?: string | null
          menu_slug?: string | null
          name: string
          shop_name?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          admin_id?: string
          code?: string | null
          composition_rate?: number | null
          contact_number?: string | null
          created_at?: string
          gst_enabled?: boolean | null
          gstin?: string | null
          id?: string
          is_active?: boolean | null
          is_composition_scheme?: boolean | null
          is_default?: boolean | null
          is_main?: boolean
          logo_url?: string | null
          menu_slug?: string | null
          name?: string
          shop_name?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_branches_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      brands: {
        Row: {
          admin_id: string
          branch_id: string | null
          created_at: string | null
          id: string
          is_active: boolean | null
          name: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          branch_id?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          updated_at?: string | null
        }
        Update: {
          admin_id?: string
          branch_id?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "brands_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_brands_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      client_webhook_endpoints: {
        Row: {
          admin_id: string
          approved_url: string | null
          branch_id: string | null
          created_at: string
          events: string[]
          id: string
          is_active: boolean
          secret: string
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          approved_url?: string | null
          branch_id?: string | null
          created_at?: string
          events?: string[]
          id?: string
          is_active?: boolean
          secret?: string
          updated_at?: string
          url: string
        }
        Update: {
          admin_id?: string
          approved_url?: string | null
          branch_id?: string | null
          created_at?: string
          events?: string[]
          id?: string
          is_active?: boolean
          secret?: string
          updated_at?: string
          url?: string
        }
        Relationships: []
      }
      client_webhook_logs: {
        Row: {
          admin_id: string
          created_at: string
          duration_ms: number | null
          endpoint_id: string | null
          event_type: string
          id: string
          payload: NonNullable<Json>
          response_body: string | null
          status_code: number | null
          success: boolean
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          created_at?: string
          duration_ms?: number | null
          endpoint_id?: string | null
          event_type: string
          id?: string
          payload?: NonNullable<Json>
          response_body?: string | null
          status_code?: number | null
          success?: boolean
        }
        Update: {
          admin_id?: string
          created_at?: string
          duration_ms?: number | null
          endpoint_id?: string | null
          event_type?: string
          id?: string
          payload?: NonNullable<Json>
          response_body?: string | null
          status_code?: number | null
          success?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "client_webhook_logs_endpoint_id_fkey"
            columns: ["endpoint_id"]
            isOneToOne: false
            referencedRelation: "client_webhook_endpoints"
            referencedColumns: ["id"]
          },
        ]
      }
      counter_connections: {
        Row: {
          admin_id: string
          created_at: string
          device_id: string
          device_label: string
          id: string
          last_seen_at: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          created_at?: string
          device_id: string
          device_label: string
          id?: string
          last_seen_at?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_id?: string
          created_at?: string
          device_id?: string
          device_label?: string
          id?: string
          last_seen_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "counter_connections_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_ledger: {
        Row: {
          admin_id: string
          amount: number
          balance_after: number
          bill_id: string | null
          branch_id: string | null
          created_at: string
          created_by: string
          customer_id: string
          id: string
          notes: string | null
          payment_mode: string | null
          transaction_type: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          amount: number
          balance_after: number
          bill_id?: string | null
          branch_id?: string | null
          created_at?: string
          created_by: string
          customer_id: string
          id?: string
          notes?: string | null
          payment_mode?: string | null
          transaction_type: string
        }
        Update: {
          admin_id?: string
          amount?: number
          balance_after?: number
          bill_id?: string | null
          branch_id?: string | null
          created_at?: string
          created_by?: string
          customer_id?: string
          id?: string
          notes?: string | null
          payment_mode?: string | null
          transaction_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_ledger_bill_id_fkey"
            columns: ["bill_id"]
            isOneToOne: false
            referencedRelation: "bills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_ledger_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_customer_ledger_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          admin_id: string | null
          branch_id: string | null
          created_at: string
          current_balance: number | null
          id: string
          khata_balance: number | null
          last_visit: string | null
          loyalty_points: number | null
          name: string | null
          phone: string
          total_spent: number | null
          updated_at: string
          visit_count: number | null
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          branch_id?: string | null
          created_at?: string
          current_balance?: number | null
          id?: string
          khata_balance?: number | null
          last_visit?: string | null
          loyalty_points?: number | null
          name?: string | null
          phone: string
          total_spent?: number | null
          updated_at?: string
          visit_count?: number | null
        }
        Update: {
          admin_id?: string | null
          branch_id?: string | null
          created_at?: string
          current_balance?: number | null
          id?: string
          khata_balance?: number | null
          last_visit?: string | null
          loyalty_points?: number | null
          name?: string | null
          phone?: string
          total_spent?: number | null
          updated_at?: string
          visit_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "customers_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_customers_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      departments: {
        Row: {
          admin_id: string
          branch_id: string | null
          created_at: string | null
          id: string
          is_active: boolean | null
          name: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          branch_id?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          updated_at?: string | null
        }
        Update: {
          admin_id?: string
          branch_id?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "departments_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_departments_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      display_settings: {
        Row: {
          branch_id: string | null
          category_order: string[] | null
          created_at: string
          id: string
          items_per_row: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          category_order?: string[] | null
          created_at?: string
          id?: string
          items_per_row?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          branch_id?: string | null
          category_order?: string[] | null
          created_at?: string
          id?: string
          items_per_row?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "display_settings_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      expense_budgets: {
        Row: {
          admin_id: string
          branch_id: string | null
          category: string
          created_at: string
          id: string
          limit_amount: number
          month: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          branch_id?: string | null
          category: string
          created_at?: string
          id?: string
          limit_amount?: number
          month: string
          updated_at?: string
        }
        Update: {
          admin_id?: string
          branch_id?: string | null
          category?: string
          created_at?: string
          id?: string
          limit_amount?: number
          month?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_expense_budgets_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      expense_categories: {
        Row: {
          admin_id: string | null
          branch_id: string | null
          created_at: string
          id: string
          is_deleted: boolean | null
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          branch_id?: string | null
          created_at?: string
          id?: string
          is_deleted?: boolean | null
          name: string
          updated_at?: string
        }
        Update: {
          admin_id?: string | null
          branch_id?: string | null
          created_at?: string
          id?: string
          is_deleted?: boolean | null
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "expense_categories_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_expense_categories_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          admin_id: string | null
          amount: number
          attachment_url: string | null
          branch_id: string | null
          category: string
          client_uuid: string | null
          created_at: string
          created_by: string
          date: string
          expense_name: string | null
          id: string
          is_petty_cash: boolean | null
          is_recurring: boolean
          note: string | null
          paid_to: string | null
          payment_mode: string | null
          recurrence: string | null
          shift_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          amount: number
          attachment_url?: string | null
          branch_id?: string | null
          category: string
          client_uuid?: string | null
          created_at?: string
          created_by: string
          date?: string
          expense_name?: string | null
          id?: string
          is_petty_cash?: boolean | null
          is_recurring?: boolean
          note?: string | null
          paid_to?: string | null
          payment_mode?: string | null
          recurrence?: string | null
          shift_id?: string | null
          updated_at?: string
        }
        Update: {
          admin_id?: string | null
          amount?: number
          attachment_url?: string | null
          branch_id?: string | null
          category?: string
          client_uuid?: string | null
          created_at?: string
          created_by?: string
          date?: string
          expense_name?: string | null
          id?: string
          is_petty_cash?: boolean | null
          is_recurring?: boolean
          note?: string | null
          paid_to?: string | null
          payment_mode?: string | null
          recurrence?: string | null
          shift_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "expenses_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_expenses_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback_form_fields: {
        Row: {
          admin_id: string
          branch_id: string
          created_at: string
          display_order: number
          field_key: string
          field_type: string
          form_id: string
          helper_text: string | null
          id: string
          is_active: boolean
          is_required: boolean
          label: string
          options: NonNullable<Json>
          placeholder: string | null
          updated_at: string
          validation: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          branch_id: string
          created_at?: string
          display_order?: number
          field_key: string
          field_type: string
          form_id: string
          helper_text?: string | null
          id?: string
          is_active?: boolean
          is_required?: boolean
          label: string
          options?: NonNullable<Json>
          placeholder?: string | null
          updated_at?: string
          validation?: NonNullable<Json>
        }
        Update: {
          admin_id?: string
          branch_id?: string
          created_at?: string
          display_order?: number
          field_key?: string
          field_type?: string
          form_id?: string
          helper_text?: string | null
          id?: string
          is_active?: boolean
          is_required?: boolean
          label?: string
          options?: NonNullable<Json>
          placeholder?: string | null
          updated_at?: string
          validation?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "feedback_form_fields_form_id_fkey"
            columns: ["form_id"]
            isOneToOne: false
            referencedRelation: "feedback_forms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_feedback_form_fields_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback_forms: {
        Row: {
          admin_id: string
          background_color: string
          border_radius: string
          branch_id: string
          cooldown_days: number
          created_at: string
          font_family: string
          header_logo_url: string | null
          id: string
          is_active: boolean
          layout_style: string
          primary_color: string
          show_shop_header: boolean
          slug: string
          submit_button_label: string
          subtitle: string | null
          text_color: string
          thank_you_message: string
          title: string
          updated_at: string
          whatsapp_reply_templates: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          background_color?: string
          border_radius?: string
          branch_id: string
          cooldown_days?: number
          created_at?: string
          font_family?: string
          header_logo_url?: string | null
          id?: string
          is_active?: boolean
          layout_style?: string
          primary_color?: string
          show_shop_header?: boolean
          slug: string
          submit_button_label?: string
          subtitle?: string | null
          text_color?: string
          thank_you_message?: string
          title?: string
          updated_at?: string
          whatsapp_reply_templates?: NonNullable<Json>
        }
        Update: {
          admin_id?: string
          background_color?: string
          border_radius?: string
          branch_id?: string
          cooldown_days?: number
          created_at?: string
          font_family?: string
          header_logo_url?: string | null
          id?: string
          is_active?: boolean
          layout_style?: string
          primary_color?: string
          show_shop_header?: boolean
          slug?: string
          submit_button_label?: string
          subtitle?: string | null
          text_color?: string
          thank_you_message?: string
          title?: string
          updated_at?: string
          whatsapp_reply_templates?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "fk_feedback_forms_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback_submissions: {
        Row: {
          admin_id: string
          branch_id: string
          created_at: string
          customer_mobile: string
          customer_name: string | null
          form_id: string
          id: string
          ip_hash: string | null
          overall_rating: number | null
          replied_at: string | null
          replied_by: string | null
          reply_notes: string | null
          responses: NonNullable<Json>
          session_id: string | null
          status: string
          submitted_at: string
          updated_at: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          branch_id: string
          created_at?: string
          customer_mobile: string
          customer_name?: string | null
          form_id: string
          id?: string
          ip_hash?: string | null
          overall_rating?: number | null
          replied_at?: string | null
          replied_by?: string | null
          reply_notes?: string | null
          responses?: NonNullable<Json>
          session_id?: string | null
          status?: string
          submitted_at?: string
          updated_at?: string
          user_agent?: string | null
        }
        Update: {
          admin_id?: string
          branch_id?: string
          created_at?: string
          customer_mobile?: string
          customer_name?: string | null
          form_id?: string
          id?: string
          ip_hash?: string | null
          overall_rating?: number | null
          replied_at?: string | null
          replied_by?: string | null
          reply_notes?: string | null
          responses?: NonNullable<Json>
          session_id?: string | null
          status?: string
          submitted_at?: string
          updated_at?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "feedback_submissions_form_id_fkey"
            columns: ["form_id"]
            isOneToOne: false
            referencedRelation: "feedback_forms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_feedback_submissions_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      happy_hours: {
        Row: {
          admin_id: string
          applies_to: string | null
          branch_id: string | null
          category: string | null
          created_at: string | null
          days_of_week: number[]
          discount_percent: number
          end_time: string
          id: string
          is_active: boolean | null
          name: string
          start_time: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          applies_to?: string | null
          branch_id?: string | null
          category?: string | null
          created_at?: string | null
          days_of_week?: number[]
          discount_percent?: number
          end_time: string
          id?: string
          is_active?: boolean | null
          name: string
          start_time: string
        }
        Update: {
          admin_id?: string
          applies_to?: string | null
          branch_id?: string | null
          category?: string | null
          created_at?: string | null
          days_of_week?: number[]
          discount_percent?: number
          end_time?: string
          id?: string
          is_active?: boolean | null
          name?: string
          start_time?: string
        }
        Relationships: []
      }
      ingredients: {
        Row: {
          admin_id: string
          branch_id: string
          cost_per_unit: number
          created_at: string
          id: string
          minimum_stock_alert: number | null
          name: string
          stock_quantity: number
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          branch_id: string
          cost_per_unit?: number
          created_at?: string
          id?: string
          minimum_stock_alert?: number | null
          name: string
          stock_quantity?: number
          unit?: string
          updated_at?: string
        }
        Update: {
          admin_id?: string
          branch_id?: string
          cost_per_unit?: number
          created_at?: string
          id?: string
          minimum_stock_alert?: number | null
          name?: string
          stock_quantity?: number
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_ingredients_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      item_batches: {
        Row: {
          admin_id: string
          batch_number: string
          branch_id: string | null
          cost_price: number | null
          created_at: string
          expiry_date: string
          id: string
          item_id: string
          mfg_date: string | null
          stock_quantity: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          batch_number: string
          branch_id?: string | null
          cost_price?: number | null
          created_at?: string
          expiry_date: string
          id?: string
          item_id: string
          mfg_date?: string | null
          stock_quantity?: number
          updated_at?: string
        }
        Update: {
          admin_id?: string
          batch_number?: string
          branch_id?: string | null
          cost_price?: number | null
          created_at?: string
          expiry_date?: string
          id?: string
          item_id?: string
          mfg_date?: string | null
          stock_quantity?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_item_batches_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "item_batches_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
        ]
      }
      item_categories: {
        Row: {
          admin_id: string | null
          branch_id: string | null
          created_at: string
          id: string
          is_deleted: boolean | null
          name: string
          print_station: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          branch_id?: string | null
          created_at?: string
          id?: string
          is_deleted?: boolean | null
          name: string
          print_station?: string
          updated_at?: string
        }
        Update: {
          admin_id?: string | null
          branch_id?: string | null
          created_at?: string
          id?: string
          is_deleted?: boolean | null
          name?: string
          print_station?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_item_categories_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "item_categories_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      item_variants: {
        Row: {
          barcode: string | null
          color: string | null
          created_at: string | null
          design: string | null
          fit: string | null
          id: string
          is_active: boolean | null
          item_id: string
          mrp: number | null
          purchase_rate: number | null
          rsp: number | null
          size: string | null
          stock_quantity: number | null
          sub_design: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          barcode?: string | null
          color?: string | null
          created_at?: string | null
          design?: string | null
          fit?: string | null
          id?: string
          is_active?: boolean | null
          item_id: string
          mrp?: number | null
          purchase_rate?: number | null
          rsp?: number | null
          size?: string | null
          stock_quantity?: number | null
          sub_design?: string | null
          updated_at?: string | null
        }
        Update: {
          barcode?: string | null
          color?: string | null
          created_at?: string | null
          design?: string | null
          fit?: string | null
          id?: string
          is_active?: boolean | null
          item_id?: string
          mrp?: number | null
          purchase_rate?: number | null
          rsp?: number | null
          size?: string | null
          stock_quantity?: number | null
          sub_design?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "item_variants_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
        ]
      }
      items: {
        Row: {
          admin_id: string | null
          allergen_warning: string | null
          available_from: string | null
          available_until: string | null
          barcode: string | null
          base_value: number | null
          branch_id: string | null
          brand_id: string | null
          category: string | null
          cooking_time_mins: number | null
          created_at: string
          department_id: string | null
          description: string | null
          display_order: number | null
          expiry_date: string | null
          expiry_mode: string
          food_type: string | null
          has_variants: boolean | null
          hsn_code: string | null
          id: string
          image_url: string | null
          inventory_quantity: number | null
          inventory_unit: string | null
          is_active: boolean
          is_saleable: boolean | null
          is_tax_inclusive: boolean | null
          is_veg: boolean | null
          media_type: string | null
          minimum_stock_alert: number | null
          name: string
          price: number
          price_swiggy: number | null
          price_zomato: number | null
          purchase_rate: number | null
          quantity_step: number | null
          quick_chips: string[] | null
          sale_count: number | null
          selling_quantity: number | null
          selling_unit: string | null
          stock_quantity: number | null
          supplier_id: string | null
          tax_rate_id: string | null
          unit: string | null
          unlimited_stock: boolean | null
          updated_at: string
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          allergen_warning?: string | null
          available_from?: string | null
          available_until?: string | null
          barcode?: string | null
          base_value?: number | null
          branch_id?: string | null
          brand_id?: string | null
          category?: string | null
          cooking_time_mins?: number | null
          created_at?: string
          department_id?: string | null
          description?: string | null
          display_order?: number | null
          expiry_date?: string | null
          expiry_mode?: string
          food_type?: string | null
          has_variants?: boolean | null
          hsn_code?: string | null
          id?: string
          image_url?: string | null
          inventory_quantity?: number | null
          inventory_unit?: string | null
          is_active?: boolean
          is_saleable?: boolean | null
          is_tax_inclusive?: boolean | null
          is_veg?: boolean | null
          media_type?: string | null
          minimum_stock_alert?: number | null
          name: string
          price: number
          price_swiggy?: number | null
          price_zomato?: number | null
          purchase_rate?: number | null
          quantity_step?: number | null
          quick_chips?: string[] | null
          sale_count?: number | null
          selling_quantity?: number | null
          selling_unit?: string | null
          stock_quantity?: number | null
          supplier_id?: string | null
          tax_rate_id?: string | null
          unit?: string | null
          unlimited_stock?: boolean | null
          updated_at?: string
          video_url?: string | null
        }
        Update: {
          admin_id?: string | null
          allergen_warning?: string | null
          available_from?: string | null
          available_until?: string | null
          barcode?: string | null
          base_value?: number | null
          branch_id?: string | null
          brand_id?: string | null
          category?: string | null
          cooking_time_mins?: number | null
          created_at?: string
          department_id?: string | null
          description?: string | null
          display_order?: number | null
          expiry_date?: string | null
          expiry_mode?: string
          food_type?: string | null
          has_variants?: boolean | null
          hsn_code?: string | null
          id?: string
          image_url?: string | null
          inventory_quantity?: number | null
          inventory_unit?: string | null
          is_active?: boolean
          is_saleable?: boolean | null
          is_tax_inclusive?: boolean | null
          is_veg?: boolean | null
          media_type?: string | null
          minimum_stock_alert?: number | null
          name?: string
          price?: number
          price_swiggy?: number | null
          price_zomato?: number | null
          purchase_rate?: number | null
          quantity_step?: number | null
          quick_chips?: string[] | null
          sale_count?: number | null
          selling_quantity?: number | null
          selling_unit?: string | null
          stock_quantity?: number | null
          supplier_id?: string | null
          tax_rate_id?: string | null
          unit?: string | null
          unlimited_stock?: boolean | null
          updated_at?: string
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_items_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "items_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "items_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "items_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "items_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "items_tax_rate_id_fkey"
            columns: ["tax_rate_id"]
            isOneToOne: false
            referencedRelation: "tax_rates"
            referencedColumns: ["id"]
          },
        ]
      }
      khata_transactions: {
        Row: {
          admin_id: string | null
          amount: number
          bill_id: string | null
          branch_id: string | null
          created_at: string | null
          created_by: string | null
          customer_id: string | null
          id: string
          note: string | null
          type: string
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          amount: number
          bill_id?: string | null
          branch_id?: string | null
          created_at?: string | null
          created_by?: string | null
          customer_id?: string | null
          id?: string
          note?: string | null
          type: string
        }
        Update: {
          admin_id?: string | null
          amount?: number
          bill_id?: string | null
          branch_id?: string | null
          created_at?: string | null
          created_by?: string | null
          customer_id?: string | null
          id?: string
          note?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_khata_transactions_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khata_transactions_bill_id_fkey"
            columns: ["bill_id"]
            isOneToOne: false
            referencedRelation: "bills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "khata_transactions_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      loyalty_transactions: {
        Row: {
          admin_id: string
          amount_redeemed: number | null
          amount_spent: number | null
          bill_id: string | null
          branch_id: string | null
          created_at: string | null
          customer_id: string | null
          id: string
          notes: string | null
          points: number
          type: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          amount_redeemed?: number | null
          amount_spent?: number | null
          bill_id?: string | null
          branch_id?: string | null
          created_at?: string | null
          customer_id?: string | null
          id?: string
          notes?: string | null
          points: number
          type: string
        }
        Update: {
          admin_id?: string
          amount_redeemed?: number | null
          amount_spent?: number | null
          bill_id?: string | null
          branch_id?: string | null
          created_at?: string | null
          customer_id?: string | null
          id?: string
          notes?: string | null
          points?: number
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "loyalty_transactions_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_leads: {
        Row: {
          created_at: string | null
          id: string
          phone: string
          shop_name: string | null
          shop_type: string | null
          source: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          phone: string
          shop_name?: string | null
          shop_type?: string | null
          source?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          phone?: string
          shop_name?: string | null
          shop_type?: string | null
          source?: string | null
        }
        Relationships: []
      }
      online_orders: {
        Row: {
          admin_id: string
          branch_id: string | null
          channel: string
          created_at: string | null
          customer_name: string | null
          id: string
          items: NonNullable<Json>
          order_id: string
          status: string
          total: number
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          branch_id?: string | null
          channel: string
          created_at?: string | null
          customer_name?: string | null
          id?: string
          items?: NonNullable<Json>
          order_id: string
          status?: string
          total?: number
          updated_at?: string | null
        }
        Update: {
          admin_id?: string
          branch_id?: string | null
          channel?: string
          created_at?: string | null
          customer_name?: string | null
          id?: string
          items?: NonNullable<Json>
          order_id?: string
          status?: string
          total?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_online_orders_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_gateway_credentials: {
        Row: {
          admin_id: string
          branch_id: string | null
          collect_channels: string
          created_at: string
          id: string
          is_active: boolean
          is_default: boolean
          key_id: string | null
          key_secret: string | null
          merchant_id: string | null
          mode: string
          provider: string
          salt_index: string | null
          salt_key: string | null
          updated_at: string
          webhook_secret: string | null
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          branch_id?: string | null
          collect_channels?: string
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          key_id?: string | null
          key_secret?: string | null
          merchant_id?: string | null
          mode?: string
          provider: string
          salt_index?: string | null
          salt_key?: string | null
          updated_at?: string
          webhook_secret?: string | null
        }
        Update: {
          admin_id?: string
          branch_id?: string | null
          collect_channels?: string
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          key_id?: string | null
          key_secret?: string | null
          merchant_id?: string | null
          mode?: string
          provider?: string
          salt_index?: string | null
          salt_key?: string | null
          updated_at?: string
          webhook_secret?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_payment_gateway_credentials_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_mandates: {
        Row: {
          admin_id: string
          amount: number
          cadence: string
          cancelled_at: string | null
          created_at: string
          environment: string
          id: string
          interval_months: number
          last_charged_at: string | null
          next_charge_at: string | null
          paused_at: string | null
          provider: string
          provider_customer_id: string | null
          provider_plan_id: string | null
          provider_subscription_id: string | null
          raw_payload: Json | null
          short_url: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          amount?: number
          cadence?: string
          cancelled_at?: string | null
          created_at?: string
          environment?: string
          id?: string
          interval_months?: number
          last_charged_at?: string | null
          next_charge_at?: string | null
          paused_at?: string | null
          provider: string
          provider_customer_id?: string | null
          provider_plan_id?: string | null
          provider_subscription_id?: string | null
          raw_payload?: Json | null
          short_url?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          admin_id?: string
          amount?: number
          cadence?: string
          cancelled_at?: string | null
          created_at?: string
          environment?: string
          id?: string
          interval_months?: number
          last_charged_at?: string | null
          next_charge_at?: string | null
          paused_at?: string | null
          provider?: string
          provider_customer_id?: string | null
          provider_plan_id?: string | null
          provider_subscription_id?: string | null
          raw_payload?: Json | null
          short_url?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_payment_mandates_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_platform_credentials: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          key_id: string | null
          key_secret: string | null
          merchant_id: string | null
          mode: string
          provider: string
          salt_index: string | null
          salt_key: string | null
          updated_at: string
          webhook_secret: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          key_id?: string | null
          key_secret?: string | null
          merchant_id?: string | null
          mode?: string
          provider: string
          salt_index?: string | null
          salt_key?: string | null
          updated_at?: string
          webhook_secret?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          key_id?: string | null
          key_secret?: string | null
          merchant_id?: string | null
          mode?: string
          provider?: string
          salt_index?: string | null
          salt_key?: string | null
          updated_at?: string
          webhook_secret?: string | null
        }
        Relationships: []
      }
      payment_settings: {
        Row: {
          default_amount: number | null
          id: string
          payment_instructions: string | null
          updated_at: string | null
          upi_id: string | null
          upi_qr_image_url: string | null
        }
        ComputedFields: never
        Insert: {
          default_amount?: number | null
          id?: string
          payment_instructions?: string | null
          updated_at?: string | null
          upi_id?: string | null
          upi_qr_image_url?: string | null
        }
        Update: {
          default_amount?: number | null
          id?: string
          payment_instructions?: string | null
          updated_at?: string | null
          upi_id?: string | null
          upi_qr_image_url?: string | null
        }
        Relationships: []
      }
      payment_transactions: {
        Row: {
          admin_id: string
          amount: number
          branch_id: string | null
          created_at: string
          currency: string
          customer_name: string | null
          customer_phone: string | null
          environment: string
          error_message: string | null
          id: string
          invoice_no: string | null
          method: string | null
          next_retry_at: string | null
          paid_at: string | null
          provider: string
          provider_link_id: string | null
          provider_order_id: string | null
          provider_payment_id: string | null
          purpose: string
          raw_payload: Json | null
          reconciled_at: string | null
          reference_id: string | null
          reference_type: string | null
          scope: string
          short_url: string | null
          status: string
          updated_at: string
          utr: string | null
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          amount?: number
          branch_id?: string | null
          created_at?: string
          currency?: string
          customer_name?: string | null
          customer_phone?: string | null
          environment?: string
          error_message?: string | null
          id?: string
          invoice_no?: string | null
          method?: string | null
          next_retry_at?: string | null
          paid_at?: string | null
          provider: string
          provider_link_id?: string | null
          provider_order_id?: string | null
          provider_payment_id?: string | null
          purpose?: string
          raw_payload?: Json | null
          reconciled_at?: string | null
          reference_id?: string | null
          reference_type?: string | null
          scope?: string
          short_url?: string | null
          status?: string
          updated_at?: string
          utr?: string | null
        }
        Update: {
          admin_id?: string
          amount?: number
          branch_id?: string | null
          created_at?: string
          currency?: string
          customer_name?: string | null
          customer_phone?: string | null
          environment?: string
          error_message?: string | null
          id?: string
          invoice_no?: string | null
          method?: string | null
          next_retry_at?: string | null
          paid_at?: string | null
          provider?: string
          provider_link_id?: string | null
          provider_order_id?: string | null
          provider_payment_id?: string | null
          purpose?: string
          raw_payload?: Json | null
          reconciled_at?: string | null
          reference_id?: string | null
          reference_type?: string | null
          scope?: string
          short_url?: string | null
          status?: string
          updated_at?: string
          utr?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_payment_transactions_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_webhook_events: {
        Row: {
          admin_id: string | null
          attempts: number
          created_at: string
          event_id: string
          event_type: string | null
          id: string
          last_error: string | null
          next_retry_at: string | null
          payload: Json | null
          processed_at: string | null
          provider: string
          scope: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          attempts?: number
          created_at?: string
          event_id: string
          event_type?: string | null
          id?: string
          last_error?: string | null
          next_retry_at?: string | null
          payload?: Json | null
          processed_at?: string | null
          provider: string
          scope?: string
          status?: string
          updated_at?: string
        }
        Update: {
          admin_id?: string | null
          attempts?: number
          created_at?: string
          event_id?: string
          event_type?: string | null
          id?: string
          last_error?: string | null
          next_retry_at?: string | null
          payload?: Json | null
          processed_at?: string | null
          provider?: string
          scope?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_payment_webhook_events_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          admin_id: string | null
          branch_id: string | null
          created_at: string
          id: string
          is_default: boolean | null
          is_disabled: boolean | null
          payment_method: Database["public"]["Enums"]["payment_mode"] | null
          payment_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          branch_id?: string | null
          created_at?: string
          id?: string
          is_default?: boolean | null
          is_disabled?: boolean | null
          payment_method?: Database["public"]["Enums"]["payment_mode"] | null
          payment_type: string
          updated_at?: string
        }
        Update: {
          admin_id?: string | null
          branch_id?: string | null
          created_at?: string
          id?: string
          is_default?: boolean | null
          is_disabled?: boolean | null
          payment_method?: Database["public"]["Enums"]["payment_mode"] | null
          payment_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_payments_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          address: string | null
          admin_id: string | null
          client_permissions: Json | null
          created_at: string
          email: string | null
          force_logout: boolean | null
          force_logout_reason: string | null
          has_qr_menu_access: boolean | null
          hotel_name: string | null
          id: string
          item_limit: number | null
          last_login: string | null
          login_count: number | null
          max_branches: number
          max_sub_users: number
          mobile_number: string | null
          multi_branch_enabled: boolean | null
          name: string
          public_ordering_enabled: boolean
          push_preferences: Json | null
          role: Database["public"]["Enums"]["app_role"]
          security_epoch: number
          shop_name: string | null
          status: string | null
          subscription_amount: number | null
          subscription_end_date: string | null
          subscription_plan: string | null
          subscription_status: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          admin_id?: string | null
          client_permissions?: Json | null
          created_at?: string
          email?: string | null
          force_logout?: boolean | null
          force_logout_reason?: string | null
          has_qr_menu_access?: boolean | null
          hotel_name?: string | null
          id?: string
          item_limit?: number | null
          last_login?: string | null
          login_count?: number | null
          max_branches?: number
          max_sub_users?: number
          mobile_number?: string | null
          multi_branch_enabled?: boolean | null
          name: string
          public_ordering_enabled?: boolean
          push_preferences?: Json | null
          role?: Database["public"]["Enums"]["app_role"]
          security_epoch?: number
          shop_name?: string | null
          status?: string | null
          subscription_amount?: number | null
          subscription_end_date?: string | null
          subscription_plan?: string | null
          subscription_status?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          address?: string | null
          admin_id?: string | null
          client_permissions?: Json | null
          created_at?: string
          email?: string | null
          force_logout?: boolean | null
          force_logout_reason?: string | null
          has_qr_menu_access?: boolean | null
          hotel_name?: string | null
          id?: string
          item_limit?: number | null
          last_login?: string | null
          login_count?: number | null
          max_branches?: number
          max_sub_users?: number
          mobile_number?: string | null
          multi_branch_enabled?: boolean | null
          name?: string
          public_ordering_enabled?: boolean
          push_preferences?: Json | null
          role?: Database["public"]["Enums"]["app_role"]
          security_epoch?: number
          shop_name?: string | null
          status?: string | null
          subscription_amount?: number | null
          subscription_end_date?: string | null
          subscription_plan?: string | null
          subscription_status?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_profiles_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      promo_banners: {
        Row: {
          admin_id: string | null
          bg_color: string | null
          branch_id: string | null
          created_at: string | null
          description: string | null
          display_order: number | null
          end_date: string | null
          id: string
          image_url: string
          is_active: boolean | null
          is_text_only: boolean | null
          link_url: string | null
          start_date: string | null
          text_color: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          bg_color?: string | null
          branch_id?: string | null
          created_at?: string | null
          description?: string | null
          display_order?: number | null
          end_date?: string | null
          id?: string
          image_url: string
          is_active?: boolean | null
          is_text_only?: boolean | null
          link_url?: string | null
          start_date?: string | null
          text_color?: string | null
          title: string
        }
        Update: {
          admin_id?: string | null
          bg_color?: string | null
          branch_id?: string | null
          created_at?: string | null
          description?: string | null
          display_order?: number | null
          end_date?: string | null
          id?: string
          image_url?: string
          is_active?: boolean | null
          is_text_only?: boolean | null
          link_url?: string | null
          start_date?: string | null
          text_color?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_promo_banners_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "promo_banners_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      providers: {
        Row: {
          admin_id: string
          branch_id: string | null
          commission_rate: number | null
          commission_type: string | null
          created_at: string
          id: string
          is_active: boolean | null
          name: string
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          branch_id?: string | null
          commission_rate?: number | null
          commission_type?: string | null
          created_at?: string
          id?: string
          is_active?: boolean | null
          name: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          admin_id?: string
          branch_id?: string | null
          commission_rate?: number | null
          commission_type?: string | null
          created_at?: string
          id?: string
          is_active?: boolean | null
          name?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_providers_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      public_rate_limits: {
        Row: {
          admin_id: string | null
          bucket_key: string
          created_at: string
          hits: number
          id: string
          scope: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          bucket_key: string
          created_at?: string
          hits?: number
          id?: string
          scope: string
          window_start: string
        }
        Update: {
          admin_id?: string | null
          bucket_key?: string
          created_at?: string
          hits?: number
          id?: string
          scope?: string
          window_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_public_rate_limits_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_distributions: {
        Row: {
          admin_id: string
          branch_id: string
          created_at: string
          id: string
          item_id: string | null
          purchase_item_id: string
          quantity: number
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          branch_id: string
          created_at?: string
          id?: string
          item_id?: string | null
          purchase_item_id: string
          quantity?: number
        }
        Update: {
          admin_id?: string
          branch_id?: string
          created_at?: string
          id?: string
          item_id?: string | null
          purchase_item_id?: string
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_purchase_distributions_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_distributions_purchase_item_id_fkey"
            columns: ["purchase_item_id"]
            isOneToOne: false
            referencedRelation: "purchase_items"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_items: {
        Row: {
          admin_id: string
          batch_no: string | null
          created_at: string
          expiry_date: string | null
          id: string
          item_name: string
          purchase_id: string
          quantity: number
          rate: number
          total: number
          unit: string | null
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          batch_no?: string | null
          created_at?: string
          expiry_date?: string | null
          id?: string
          item_name: string
          purchase_id: string
          quantity?: number
          rate?: number
          total?: number
          unit?: string | null
        }
        Update: {
          admin_id?: string
          batch_no?: string | null
          created_at?: string
          expiry_date?: string | null
          id?: string
          item_name?: string
          purchase_id?: string
          quantity?: number
          rate?: number
          total?: number
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_purchase_items_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_items_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "purchases"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_payments: {
        Row: {
          admin_id: string
          amount: number
          created_at: string
          created_by: string | null
          id: string
          notes: string | null
          payment_date: string
          payment_mode: string
          purchase_id: string
          reference_no: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          amount: number
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          payment_date?: string
          payment_mode: string
          purchase_id: string
          reference_no?: string | null
          updated_at?: string
        }
        Update: {
          admin_id?: string
          amount?: number
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          payment_date?: string
          payment_mode?: string
          purchase_id?: string
          reference_no?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_purchase_payments_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_payments_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "purchases"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_return_items: {
        Row: {
          admin_id: string
          branch_id: string
          created_at: string
          id: string
          item_id: string | null
          item_name: string
          quantity: number
          rate: number
          return_id: string
          total: number
          unit: string | null
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          branch_id: string
          created_at?: string
          id?: string
          item_id?: string | null
          item_name: string
          quantity: number
          rate?: number
          return_id: string
          total?: number
          unit?: string | null
        }
        Update: {
          admin_id?: string
          branch_id?: string
          created_at?: string
          id?: string
          item_id?: string | null
          item_name?: string
          quantity?: number
          rate?: number
          return_id?: string
          total?: number
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_purchase_return_items_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_return_items_return_id_fkey"
            columns: ["return_id"]
            isOneToOne: false
            referencedRelation: "purchase_returns"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_returns: {
        Row: {
          admin_id: string
          created_at: string
          created_by: string | null
          id: string
          notes: string | null
          purchase_id: string | null
          reason: string | null
          return_date: string
          return_no: string
          supplier_id: string | null
          total_amount: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          purchase_id?: string | null
          reason?: string | null
          return_date?: string
          return_no: string
          supplier_id?: string | null
          total_amount?: number
          updated_at?: string
        }
        Update: {
          admin_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          purchase_id?: string | null
          reason?: string | null
          return_date?: string
          return_no?: string
          supplier_id?: string | null
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_purchase_returns_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_returns_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "purchases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_returns_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      purchases: {
        Row: {
          admin_id: string
          created_at: string
          created_by: string | null
          grn_no: string | null
          id: string
          invoice_no: string | null
          notes: string | null
          purchase_date: string
          purchase_no: string
          status: string
          supplier_id: string | null
          total_amount: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          created_at?: string
          created_by?: string | null
          grn_no?: string | null
          id?: string
          invoice_no?: string | null
          notes?: string | null
          purchase_date?: string
          purchase_no: string
          status?: string
          supplier_id?: string | null
          total_amount?: number
          updated_at?: string
        }
        Update: {
          admin_id?: string
          created_at?: string
          created_by?: string | null
          grn_no?: string | null
          id?: string
          invoice_no?: string | null
          notes?: string | null
          purchase_date?: string
          purchase_no?: string
          status?: string
          supplier_id?: string | null
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_purchases_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchases_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      push_queue: {
        Row: {
          attempts: number
          body: string
          claim_id: string | null
          claimed_at: string | null
          created_at: string | null
          data: Json | null
          fcm_result: Json | null
          id: string
          next_attempt_at: string
          processed: boolean | null
          title: string
          token: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          body: string
          claim_id?: string | null
          claimed_at?: string | null
          created_at?: string | null
          data?: Json | null
          fcm_result?: Json | null
          id?: string
          next_attempt_at?: string
          processed?: boolean | null
          title: string
          token?: string | null
          user_id: string
        }
        Update: {
          attempts?: number
          body?: string
          claim_id?: string | null
          claimed_at?: string | null
          created_at?: string | null
          data?: Json | null
          fcm_result?: Json | null
          id?: string
          next_attempt_at?: string
          processed?: boolean | null
          title?: string
          token?: string | null
          user_id?: string
        }
        Relationships: []
      }
      recipes: {
        Row: {
          admin_id: string
          branch_id: string
          created_at: string
          id: string
          ingredient_id: string
          item_id: string
          quantity: number
          recipe_unit: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          branch_id: string
          created_at?: string
          id?: string
          ingredient_id: string
          item_id: string
          quantity: number
          recipe_unit?: string | null
          updated_at?: string
        }
        Update: {
          admin_id?: string
          branch_id?: string
          created_at?: string
          id?: string
          ingredient_id?: string
          item_id?: string
          quantity?: number
          recipe_unit?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_recipes_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipes_ingredient_id_fkey"
            columns: ["ingredient_id"]
            isOneToOne: false
            referencedRelation: "ingredients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipes_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
        ]
      }
      remote_orders: {
        Row: {
          accepted_at: string | null
          admin_id: string
          branch_id: string
          collected_by_name: string | null
          collected_by_phone: string | null
          completed_at: string | null
          created_at: string | null
          customer_address: string | null
          customer_fcm_token: string | null
          customer_latitude: number | null
          customer_longitude: number | null
          customer_name: string
          customer_phone: string
          delivery_address: string | null
          delivery_distance_km: number | null
          delivery_fee: number
          device_id: string
          estimated_prep_time: number | null
          estimated_wait_minutes: number | null
          feedback_text: string | null
          id: string
          is_delegate_pickup: boolean | null
          is_paid: boolean | null
          is_scheduled: boolean | null
          items: NonNullable<Json>
          no_show_at: string | null
          order_number: string
          order_type: string
          out_for_delivery_at: string | null
          packaging_fee: number
          payment_link_url: string | null
          payment_method: string | null
          payment_mode: string | null
          payment_reference: string | null
          pickup_pin: string | null
          rating: number | null
          ready_at: string | null
          reject_reason: string | null
          rejection_reason: string | null
          scheduled_for: string | null
          status: string
          subtotal: number
          surge_fee: number
          tax_total: number
          tip_amount: number
          total_amount: number
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          admin_id: string
          branch_id: string
          collected_by_name?: string | null
          collected_by_phone?: string | null
          completed_at?: string | null
          created_at?: string | null
          customer_address?: string | null
          customer_fcm_token?: string | null
          customer_latitude?: number | null
          customer_longitude?: number | null
          customer_name: string
          customer_phone: string
          delivery_address?: string | null
          delivery_distance_km?: number | null
          delivery_fee?: number
          device_id: string
          estimated_prep_time?: number | null
          estimated_wait_minutes?: number | null
          feedback_text?: string | null
          id?: string
          is_delegate_pickup?: boolean | null
          is_paid?: boolean | null
          is_scheduled?: boolean | null
          items?: NonNullable<Json>
          no_show_at?: string | null
          order_number: string
          order_type: string
          out_for_delivery_at?: string | null
          packaging_fee?: number
          payment_link_url?: string | null
          payment_method?: string | null
          payment_mode?: string | null
          payment_reference?: string | null
          pickup_pin?: string | null
          rating?: number | null
          ready_at?: string | null
          reject_reason?: string | null
          rejection_reason?: string | null
          scheduled_for?: string | null
          status?: string
          subtotal?: number
          surge_fee?: number
          tax_total?: number
          tip_amount?: number
          total_amount?: number
          updated_at?: string | null
        }
        Update: {
          accepted_at?: string | null
          admin_id?: string
          branch_id?: string
          collected_by_name?: string | null
          collected_by_phone?: string | null
          completed_at?: string | null
          created_at?: string | null
          customer_address?: string | null
          customer_fcm_token?: string | null
          customer_latitude?: number | null
          customer_longitude?: number | null
          customer_name?: string
          customer_phone?: string
          delivery_address?: string | null
          delivery_distance_km?: number | null
          delivery_fee?: number
          device_id?: string
          estimated_prep_time?: number | null
          estimated_wait_minutes?: number | null
          feedback_text?: string | null
          id?: string
          is_delegate_pickup?: boolean | null
          is_paid?: boolean | null
          is_scheduled?: boolean | null
          items?: NonNullable<Json>
          no_show_at?: string | null
          order_number?: string
          order_type?: string
          out_for_delivery_at?: string | null
          packaging_fee?: number
          payment_link_url?: string | null
          payment_method?: string | null
          payment_mode?: string | null
          payment_reference?: string | null
          pickup_pin?: string | null
          rating?: number | null
          ready_at?: string | null
          reject_reason?: string | null
          rejection_reason?: string | null
          scheduled_for?: string | null
          status?: string
          subtotal?: number
          surge_fee?: number
          tax_total?: number
          tip_amount?: number
          total_amount?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_remote_orders_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "remote_orders_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      rum_events: {
        Row: {
          admin_id: string | null
          created_at: string
          id: string
          meta: Json | null
          metric_name: string
          metric_type: string
          route: string | null
          user_agent: string | null
          user_id: string | null
          value_ms: number | null
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          created_at?: string
          id?: string
          meta?: Json | null
          metric_name: string
          metric_type: string
          route?: string | null
          user_agent?: string | null
          user_id?: string | null
          value_ms?: number | null
        }
        Update: {
          admin_id?: string | null
          created_at?: string
          id?: string
          meta?: Json | null
          metric_name?: string
          metric_type?: string
          route?: string | null
          user_agent?: string | null
          user_id?: string | null
          value_ms?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_rum_events_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      security_audit_log: {
        Row: {
          action: string
          actor_profile_id: string | null
          actor_role: string | null
          actor_user_id: string | null
          admin_id: string | null
          created_at: string
          details: NonNullable<Json>
          event_type: string
          id: string
          severity: string
          target_record_id: string | null
          target_table: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_profile_id?: string | null
          actor_role?: string | null
          actor_user_id?: string | null
          admin_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          event_type: string
          id?: string
          severity?: string
          target_record_id?: string | null
          target_table?: string | null
        }
        Update: {
          action?: string
          actor_profile_id?: string | null
          actor_role?: string | null
          actor_user_id?: string | null
          admin_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          event_type?: string
          id?: string
          severity?: string
          target_record_id?: string | null
          target_table?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_security_audit_log_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      shift_audit_log: {
        Row: {
          action: string
          admin_id: string
          branch_id: string | null
          created_at: string | null
          details: string | null
          id: string
          new_values: Json | null
          old_values: Json | null
          performed_by: string | null
          shift_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_id: string
          branch_id?: string | null
          created_at?: string | null
          details?: string | null
          id?: string
          new_values?: Json | null
          old_values?: Json | null
          performed_by?: string | null
          shift_id?: string | null
        }
        Update: {
          action?: string
          admin_id?: string
          branch_id?: string | null
          created_at?: string | null
          details?: string | null
          id?: string
          new_values?: Json | null
          old_values?: Json | null
          performed_by?: string | null
          shift_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_shift_audit_log_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_audit_log_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
        ]
      }
      shift_reconciliations: {
        Row: {
          actual_cash: number
          adjustments: number
          admin_id: string
          branch_id: string | null
          cash_sales: number
          closed_at: string
          closed_by: string | null
          created_at: string
          expected_cash: number
          float_accepted_amount: number | null
          float_accepted_at: string | null
          float_accepted_by: string | null
          handover_float: number | null
          handover_staff: string | null
          id: string
          mid_shift_safe_drops: number
          notes: string | null
          opened_at: string | null
          opening_cash: number
          payment_breakdown: NonNullable<Json>
          safe_drop: number | null
          shift_id: string | null
          shift_name: string | null
          total_bills: number
          total_sales: number
          variance: number
        }
        ComputedFields: never
        Insert: {
          actual_cash?: number
          adjustments?: number
          admin_id: string
          branch_id?: string | null
          cash_sales?: number
          closed_at?: string
          closed_by?: string | null
          created_at?: string
          expected_cash?: number
          float_accepted_amount?: number | null
          float_accepted_at?: string | null
          float_accepted_by?: string | null
          handover_float?: number | null
          handover_staff?: string | null
          id?: string
          mid_shift_safe_drops?: number
          notes?: string | null
          opened_at?: string | null
          opening_cash?: number
          payment_breakdown?: NonNullable<Json>
          safe_drop?: number | null
          shift_id?: string | null
          shift_name?: string | null
          total_bills?: number
          total_sales?: number
          variance?: number
        }
        Update: {
          actual_cash?: number
          adjustments?: number
          admin_id?: string
          branch_id?: string | null
          cash_sales?: number
          closed_at?: string
          closed_by?: string | null
          created_at?: string
          expected_cash?: number
          float_accepted_amount?: number | null
          float_accepted_at?: string | null
          float_accepted_by?: string | null
          handover_float?: number | null
          handover_staff?: string | null
          id?: string
          mid_shift_safe_drops?: number
          notes?: string | null
          opened_at?: string | null
          opening_cash?: number
          payment_breakdown?: NonNullable<Json>
          safe_drop?: number | null
          shift_id?: string | null
          shift_name?: string | null
          total_bills?: number
          total_sales?: number
          variance?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_shift_reconciliations_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_reconciliations_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
        ]
      }
      shift_safe_drops: {
        Row: {
          admin_id: string
          amount: number
          branch_id: string | null
          created_at: string
          id: string
          note: string | null
          recorded_by: string | null
          shift_id: string
          taken_by: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          amount: number
          branch_id?: string | null
          created_at?: string
          id?: string
          note?: string | null
          recorded_by?: string | null
          shift_id: string
          taken_by: string
        }
        Update: {
          admin_id?: string
          amount?: number
          branch_id?: string | null
          created_at?: string
          id?: string
          note?: string | null
          recorded_by?: string | null
          shift_id?: string
          taken_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "shift_safe_drops_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
        ]
      }
      shifts: {
        Row: {
          actual_closing_cash: number | null
          admin_id: string
          branch_id: string | null
          closed_at: string | null
          created_at: string | null
          expected_closing_cash: number | null
          id: string
          notes: string | null
          opened_at: string | null
          opening_cash: number
          shift_name: string | null
          status: string
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actual_closing_cash?: number | null
          admin_id: string
          branch_id?: string | null
          closed_at?: string | null
          created_at?: string | null
          expected_closing_cash?: number | null
          id?: string
          notes?: string | null
          opened_at?: string | null
          opening_cash?: number
          shift_name?: string | null
          status?: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          actual_closing_cash?: number | null
          admin_id?: string
          branch_id?: string | null
          closed_at?: string | null
          created_at?: string | null
          expected_closing_cash?: number | null
          id?: string
          notes?: string | null
          opened_at?: string | null
          opening_cash?: number
          shift_name?: string | null
          status?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_shifts_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_settings: {
        Row: {
          address: string | null
          allow_void_bills: boolean | null
          antitheft_bill_edit: boolean | null
          antitheft_cash_drawer: boolean | null
          antitheft_discount_threshold_amt: number | null
          antitheft_discount_threshold_pct: number | null
          antitheft_enabled: boolean | null
          antitheft_high_discount: boolean | null
          antitheft_kot_item_delete: boolean | null
          antitheft_shift_variance: boolean | null
          antitheft_shift_variance_amt: number | null
          antitheft_void_after_kot: boolean | null
          auto_cut: boolean
          auto_report_enabled: boolean | null
          auto_report_time: string | null
          bill_bottom_text: string | null
          bill_font_family: string | null
          bill_font_scale: number | null
          branch_id: string | null
          business_type: string
          calci_billing_enabled: boolean | null
          calci_shortcodes: Json | null
          chatbot_enabled: boolean
          chatbot_greeting: string | null
          composition_rate: number | null
          contact_number: string | null
          cover_photo_url: string | null
          created_at: string | null
          daily_summary_time: string | null
          default_cooking_time_mins: number
          default_order_type: string | null
          default_payment_gateway: string | null
          delivery_fee_base: number | null
          delivery_fee_flat: number | null
          delivery_fee_free_km: number | null
          delivery_fee_mode: string | null
          delivery_fee_per_km: number | null
          facebook: string | null
          fcm_enabled: boolean | null
          fcm_unlocked: boolean | null
          ga_measurement_id: string | null
          google_review_url: string | null
          gst_enabled: boolean | null
          gstin: string | null
          id: string
          instagram: string | null
          is_composition_scheme: boolean | null
          khata_billing_enabled: boolean | null
          khata_dues_alert_enabled: boolean | null
          khata_dues_threshold: number | null
          kitchen_busy_buffer_mins: number
          kitchen_busy_until: string | null
          live_bill_push_enabled: boolean | null
          live_bill_push_unlocked: boolean | null
          logo_url: string | null
          low_stock_notification_enabled: boolean | null
          loyalty_earn_per_rupee: number | null
          loyalty_enabled: boolean | null
          loyalty_redeem_rate: number | null
          max_delivery_radius_km: number | null
          menu_ai_features_enabled: boolean | null
          menu_background_color: string | null
          menu_border_radius: string | null
          menu_font_family: string | null
          menu_glassmorphism: boolean | null
          menu_items_per_row: number | null
          menu_layout_style: string | null
          menu_primary_color: string | null
          menu_secondary_color: string | null
          menu_show_address: boolean | null
          menu_show_category_header: boolean | null
          menu_show_phone: boolean | null
          menu_show_shop_name: boolean | null
          menu_slug: string | null
          menu_text_color: string | null
          meta_pixel_id: string | null
          native_app_unlocked: boolean | null
          offline_grace_days: number | null
          operating_hours: Json | null
          packaging_fee_mode: string | null
          packaging_fee_value: number | null
          portal_theme_id: string | null
          printer_width: string | null
          promo_reel_image_url: string | null
          promo_reel_url: string | null
          pwa_enabled: boolean
          qr_payment_enabled: boolean
          quick_bill_enabled: boolean | null
          receipt_qr_enabled: boolean
          receipt_qr_type: string | null
          remote_order_flow: string | null
          remote_order_modes: string | null
          remote_ordering_enabled: boolean | null
          remote_ordering_paused: boolean | null
          remote_payment_methods: string
          require_payment_before_order: boolean | null
          require_payment_before_table_order: boolean | null
          revenue_milestone_amount: number | null
          revenue_milestone_enabled: boolean | null
          shift_management_enabled: boolean | null
          shift_management_unlocked: boolean | null
          shift_mode: string | null
          shop_latitude: number | null
          shop_longitude: number | null
          shop_name: string | null
          show_facebook: boolean | null
          show_instagram: boolean | null
          show_order_type: boolean | null
          show_whatsapp: boolean | null
          slow_day_alert_enabled: boolean | null
          slow_day_alert_hour: number | null
          store_status_override: string | null
          surge_fee_amount: number | null
          surge_fee_enabled: boolean | null
          table_qr_protection: string | null
          telegram: string | null
          tipping_enabled: boolean | null
          updated_at: string | null
          upi_id: string | null
          upi_name: string | null
          user_id: string
          visible_nav_pages: string[] | null
          whatsapp: string | null
          whatsapp_auto_send_payment_link: boolean
          whatsapp_bill_share_enabled: boolean | null
          whatsapp_business_api_enabled: boolean | null
          whatsapp_nightly_phone: string | null
          whatsapp_nightly_summary: boolean | null
          whatsapp_nightly_time: string | null
          whatsapp_order_number: string | null
          whatsapp_ordering_enabled: boolean
          whatsapp_ordering_mode: string
          whatsapp_share_mode: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          allow_void_bills?: boolean | null
          antitheft_bill_edit?: boolean | null
          antitheft_cash_drawer?: boolean | null
          antitheft_discount_threshold_amt?: number | null
          antitheft_discount_threshold_pct?: number | null
          antitheft_enabled?: boolean | null
          antitheft_high_discount?: boolean | null
          antitheft_kot_item_delete?: boolean | null
          antitheft_shift_variance?: boolean | null
          antitheft_shift_variance_amt?: number | null
          antitheft_void_after_kot?: boolean | null
          auto_cut?: boolean
          auto_report_enabled?: boolean | null
          auto_report_time?: string | null
          bill_bottom_text?: string | null
          bill_font_family?: string | null
          bill_font_scale?: number | null
          branch_id?: string | null
          business_type?: string
          calci_billing_enabled?: boolean | null
          calci_shortcodes?: Json | null
          chatbot_enabled?: boolean
          chatbot_greeting?: string | null
          composition_rate?: number | null
          contact_number?: string | null
          cover_photo_url?: string | null
          created_at?: string | null
          daily_summary_time?: string | null
          default_cooking_time_mins?: number
          default_order_type?: string | null
          default_payment_gateway?: string | null
          delivery_fee_base?: number | null
          delivery_fee_flat?: number | null
          delivery_fee_free_km?: number | null
          delivery_fee_mode?: string | null
          delivery_fee_per_km?: number | null
          facebook?: string | null
          fcm_enabled?: boolean | null
          fcm_unlocked?: boolean | null
          ga_measurement_id?: string | null
          google_review_url?: string | null
          gst_enabled?: boolean | null
          gstin?: string | null
          id?: string
          instagram?: string | null
          is_composition_scheme?: boolean | null
          khata_billing_enabled?: boolean | null
          khata_dues_alert_enabled?: boolean | null
          khata_dues_threshold?: number | null
          kitchen_busy_buffer_mins?: number
          kitchen_busy_until?: string | null
          live_bill_push_enabled?: boolean | null
          live_bill_push_unlocked?: boolean | null
          logo_url?: string | null
          low_stock_notification_enabled?: boolean | null
          loyalty_earn_per_rupee?: number | null
          loyalty_enabled?: boolean | null
          loyalty_redeem_rate?: number | null
          max_delivery_radius_km?: number | null
          menu_ai_features_enabled?: boolean | null
          menu_background_color?: string | null
          menu_border_radius?: string | null
          menu_font_family?: string | null
          menu_glassmorphism?: boolean | null
          menu_items_per_row?: number | null
          menu_layout_style?: string | null
          menu_primary_color?: string | null
          menu_secondary_color?: string | null
          menu_show_address?: boolean | null
          menu_show_category_header?: boolean | null
          menu_show_phone?: boolean | null
          menu_show_shop_name?: boolean | null
          menu_slug?: string | null
          menu_text_color?: string | null
          meta_pixel_id?: string | null
          native_app_unlocked?: boolean | null
          offline_grace_days?: number | null
          operating_hours?: Json | null
          packaging_fee_mode?: string | null
          packaging_fee_value?: number | null
          portal_theme_id?: string | null
          printer_width?: string | null
          promo_reel_image_url?: string | null
          promo_reel_url?: string | null
          pwa_enabled?: boolean
          qr_payment_enabled?: boolean
          quick_bill_enabled?: boolean | null
          receipt_qr_enabled?: boolean
          receipt_qr_type?: string | null
          remote_order_flow?: string | null
          remote_order_modes?: string | null
          remote_ordering_enabled?: boolean | null
          remote_ordering_paused?: boolean | null
          remote_payment_methods?: string
          require_payment_before_order?: boolean | null
          require_payment_before_table_order?: boolean | null
          revenue_milestone_amount?: number | null
          revenue_milestone_enabled?: boolean | null
          shift_management_enabled?: boolean | null
          shift_management_unlocked?: boolean | null
          shift_mode?: string | null
          shop_latitude?: number | null
          shop_longitude?: number | null
          shop_name?: string | null
          show_facebook?: boolean | null
          show_instagram?: boolean | null
          show_order_type?: boolean | null
          show_whatsapp?: boolean | null
          slow_day_alert_enabled?: boolean | null
          slow_day_alert_hour?: number | null
          store_status_override?: string | null
          surge_fee_amount?: number | null
          surge_fee_enabled?: boolean | null
          table_qr_protection?: string | null
          telegram?: string | null
          tipping_enabled?: boolean | null
          updated_at?: string | null
          upi_id?: string | null
          upi_name?: string | null
          user_id: string
          visible_nav_pages?: string[] | null
          whatsapp?: string | null
          whatsapp_auto_send_payment_link?: boolean
          whatsapp_bill_share_enabled?: boolean | null
          whatsapp_business_api_enabled?: boolean | null
          whatsapp_nightly_phone?: string | null
          whatsapp_nightly_summary?: boolean | null
          whatsapp_nightly_time?: string | null
          whatsapp_order_number?: string | null
          whatsapp_ordering_enabled?: boolean
          whatsapp_ordering_mode?: string
          whatsapp_share_mode?: string | null
        }
        Update: {
          address?: string | null
          allow_void_bills?: boolean | null
          antitheft_bill_edit?: boolean | null
          antitheft_cash_drawer?: boolean | null
          antitheft_discount_threshold_amt?: number | null
          antitheft_discount_threshold_pct?: number | null
          antitheft_enabled?: boolean | null
          antitheft_high_discount?: boolean | null
          antitheft_kot_item_delete?: boolean | null
          antitheft_shift_variance?: boolean | null
          antitheft_shift_variance_amt?: number | null
          antitheft_void_after_kot?: boolean | null
          auto_cut?: boolean
          auto_report_enabled?: boolean | null
          auto_report_time?: string | null
          bill_bottom_text?: string | null
          bill_font_family?: string | null
          bill_font_scale?: number | null
          branch_id?: string | null
          business_type?: string
          calci_billing_enabled?: boolean | null
          calci_shortcodes?: Json | null
          chatbot_enabled?: boolean
          chatbot_greeting?: string | null
          composition_rate?: number | null
          contact_number?: string | null
          cover_photo_url?: string | null
          created_at?: string | null
          daily_summary_time?: string | null
          default_cooking_time_mins?: number
          default_order_type?: string | null
          default_payment_gateway?: string | null
          delivery_fee_base?: number | null
          delivery_fee_flat?: number | null
          delivery_fee_free_km?: number | null
          delivery_fee_mode?: string | null
          delivery_fee_per_km?: number | null
          facebook?: string | null
          fcm_enabled?: boolean | null
          fcm_unlocked?: boolean | null
          ga_measurement_id?: string | null
          google_review_url?: string | null
          gst_enabled?: boolean | null
          gstin?: string | null
          id?: string
          instagram?: string | null
          is_composition_scheme?: boolean | null
          khata_billing_enabled?: boolean | null
          khata_dues_alert_enabled?: boolean | null
          khata_dues_threshold?: number | null
          kitchen_busy_buffer_mins?: number
          kitchen_busy_until?: string | null
          live_bill_push_enabled?: boolean | null
          live_bill_push_unlocked?: boolean | null
          logo_url?: string | null
          low_stock_notification_enabled?: boolean | null
          loyalty_earn_per_rupee?: number | null
          loyalty_enabled?: boolean | null
          loyalty_redeem_rate?: number | null
          max_delivery_radius_km?: number | null
          menu_ai_features_enabled?: boolean | null
          menu_background_color?: string | null
          menu_border_radius?: string | null
          menu_font_family?: string | null
          menu_glassmorphism?: boolean | null
          menu_items_per_row?: number | null
          menu_layout_style?: string | null
          menu_primary_color?: string | null
          menu_secondary_color?: string | null
          menu_show_address?: boolean | null
          menu_show_category_header?: boolean | null
          menu_show_phone?: boolean | null
          menu_show_shop_name?: boolean | null
          menu_slug?: string | null
          menu_text_color?: string | null
          meta_pixel_id?: string | null
          native_app_unlocked?: boolean | null
          offline_grace_days?: number | null
          operating_hours?: Json | null
          packaging_fee_mode?: string | null
          packaging_fee_value?: number | null
          portal_theme_id?: string | null
          printer_width?: string | null
          promo_reel_image_url?: string | null
          promo_reel_url?: string | null
          pwa_enabled?: boolean
          qr_payment_enabled?: boolean
          quick_bill_enabled?: boolean | null
          receipt_qr_enabled?: boolean
          receipt_qr_type?: string | null
          remote_order_flow?: string | null
          remote_order_modes?: string | null
          remote_ordering_enabled?: boolean | null
          remote_ordering_paused?: boolean | null
          remote_payment_methods?: string
          require_payment_before_order?: boolean | null
          require_payment_before_table_order?: boolean | null
          revenue_milestone_amount?: number | null
          revenue_milestone_enabled?: boolean | null
          shift_management_enabled?: boolean | null
          shift_management_unlocked?: boolean | null
          shift_mode?: string | null
          shop_latitude?: number | null
          shop_longitude?: number | null
          shop_name?: string | null
          show_facebook?: boolean | null
          show_instagram?: boolean | null
          show_order_type?: boolean | null
          show_whatsapp?: boolean | null
          slow_day_alert_enabled?: boolean | null
          slow_day_alert_hour?: number | null
          store_status_override?: string | null
          surge_fee_amount?: number | null
          surge_fee_enabled?: boolean | null
          table_qr_protection?: string | null
          telegram?: string | null
          tipping_enabled?: boolean | null
          updated_at?: string | null
          upi_id?: string | null
          upi_name?: string | null
          user_id?: string
          visible_nav_pages?: string[] | null
          whatsapp?: string | null
          whatsapp_auto_send_payment_link?: boolean
          whatsapp_bill_share_enabled?: boolean | null
          whatsapp_business_api_enabled?: boolean | null
          whatsapp_nightly_phone?: string | null
          whatsapp_nightly_summary?: boolean | null
          whatsapp_nightly_time?: string | null
          whatsapp_order_number?: string | null
          whatsapp_ordering_enabled?: boolean
          whatsapp_ordering_mode?: string
          whatsapp_share_mode?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shop_settings_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_whatsapp_credentials: {
        Row: {
          branch_id: string | null
          created_at: string
          id: string
          updated_at: string
          user_id: string
          whatsapp_business_api_token: string | null
          whatsapp_business_phone_id: string | null
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          created_at?: string
          id?: string
          updated_at?: string
          user_id: string
          whatsapp_business_api_token?: string | null
          whatsapp_business_phone_id?: string | null
        }
        Update: {
          branch_id?: string | null
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
          whatsapp_business_api_token?: string | null
          whatsapp_business_phone_id?: string | null
        }
        Relationships: []
      }
      stock_adjustments: {
        Row: {
          admin_id: string
          branch_id: string
          change_qty: number
          created_at: string
          created_by: string | null
          id: string
          item_id: string
          notes: string | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          branch_id: string
          change_qty: number
          created_at?: string
          created_by?: string | null
          id?: string
          item_id: string
          notes?: string | null
          reason?: string
        }
        Update: {
          admin_id?: string
          branch_id?: string
          change_qty?: number
          created_at?: string
          created_by?: string | null
          id?: string
          item_id?: string
          notes?: string | null
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_stock_adjustments_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_ledger: {
        Row: {
          admin_id: string
          balance_after: number | null
          branch_id: string
          change_qty: number
          created_at: string
          created_by: string | null
          id: string
          item_id: string
          notes: string | null
          reason: string | null
          source_id: string | null
          source_type: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          balance_after?: number | null
          branch_id: string
          change_qty: number
          created_at?: string
          created_by?: string | null
          id?: string
          item_id: string
          notes?: string | null
          reason?: string | null
          source_id?: string | null
          source_type: string
        }
        Update: {
          admin_id?: string
          balance_after?: number | null
          branch_id?: string
          change_qty?: number
          created_at?: string
          created_by?: string | null
          id?: string
          item_id?: string
          notes?: string | null
          reason?: string | null
          source_id?: string | null
          source_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_stock_ledger_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_transfer_items: {
        Row: {
          admin_id: string
          created_at: string
          from_item_id: string
          id: string
          item_name: string
          quantity: number
          to_item_id: string
          transfer_id: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          created_at?: string
          from_item_id: string
          id?: string
          item_name: string
          quantity: number
          to_item_id: string
          transfer_id: string
        }
        Update: {
          admin_id?: string
          created_at?: string
          from_item_id?: string
          id?: string
          item_name?: string
          quantity?: number
          to_item_id?: string
          transfer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_stock_transfer_items_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_transfer_items_transfer_id_fkey"
            columns: ["transfer_id"]
            isOneToOne: false
            referencedRelation: "stock_transfers"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_transfers: {
        Row: {
          admin_id: string
          created_at: string
          created_by: string | null
          from_branch_id: string
          id: string
          notes: string | null
          status: string
          to_branch_id: string
          transfer_date: string
          transfer_no: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          created_at?: string
          created_by?: string | null
          from_branch_id: string
          id?: string
          notes?: string | null
          status?: string
          to_branch_id: string
          transfer_date?: string
          transfer_no: string
          updated_at?: string
        }
        Update: {
          admin_id?: string
          created_at?: string
          created_by?: string | null
          from_branch_id?: string
          id?: string
          notes?: string | null
          status?: string
          to_branch_id?: string
          transfer_date?: string
          transfer_no?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_stock_transfers_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_pack_pricing: {
        Row: {
          admin_id: string
          branch_id: string | null
          created_at: string
          discount_percentage: number
          id: string
          is_active: boolean
          months: number
          price_per_month: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          branch_id?: string | null
          created_at?: string
          discount_percentage?: number
          id?: string
          is_active?: boolean
          months: number
          price_per_month?: number | null
          updated_at?: string
        }
        Update: {
          admin_id?: string
          branch_id?: string | null
          created_at?: string
          discount_percentage?: number
          id?: string
          is_active?: boolean
          months?: number
          price_per_month?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_subscription_pack_pricing_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_payments: {
        Row: {
          admin_id: string | null
          amount: number
          confirmed_at: string | null
          confirmed_by: string | null
          created_at: string | null
          gateway_provider: string | null
          gateway_txn_id: string | null
          id: string
          notes: string | null
          payment_method: string | null
          period_end: string | null
          period_start: string | null
          status: string | null
          transaction_ref: string | null
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          amount: number
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string | null
          gateway_provider?: string | null
          gateway_txn_id?: string | null
          id?: string
          notes?: string | null
          payment_method?: string | null
          period_end?: string | null
          period_start?: string | null
          status?: string | null
          transaction_ref?: string | null
        }
        Update: {
          admin_id?: string | null
          amount?: number
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string | null
          gateway_provider?: string | null
          gateway_txn_id?: string | null
          id?: string
          notes?: string | null
          payment_method?: string | null
          period_end?: string | null
          period_start?: string | null
          status?: string | null
          transaction_ref?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_subscription_payments_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_payments_confirmed_by_fkey"
            columns: ["confirmed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_plan_requests: {
        Row: {
          admin_id: string
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision_note: string | null
          id: string
          plan_id: string | null
          plan_name: string
          price_per_month: number
          requested_by: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          id?: string
          plan_id?: string | null
          plan_name: string
          price_per_month: number
          requested_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          admin_id?: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          id?: string
          plan_id?: string | null
          plan_name?: string
          price_per_month?: number
          requested_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_plan_requests_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_plan_requests_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_plans: {
        Row: {
          created_at: string
          description: string | null
          features: string[]
          id: string
          is_active: boolean
          is_popular: boolean
          max_branches: number
          max_sub_users: number
          name: string
          price_per_month: number
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          features?: string[]
          id?: string
          is_active?: boolean
          is_popular?: boolean
          max_branches?: number
          max_sub_users?: number
          name: string
          price_per_month?: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          features?: string[]
          id?: string
          is_active?: boolean
          is_popular?: boolean
          max_branches?: number
          max_sub_users?: number
          name?: string
          price_per_month?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      super_admin_settings: {
        Row: {
          id: number
          landing_page_config: Json | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          id?: number
          landing_page_config?: Json | null
          updated_at?: string | null
        }
        Update: {
          id?: number
          landing_page_config?: Json | null
          updated_at?: string | null
        }
        Relationships: []
      }
      suppliers: {
        Row: {
          address: string | null
          admin_id: string
          branch_id: string | null
          created_at: string
          created_by: string | null
          email: string | null
          gstin: string | null
          id: string
          is_active: boolean
          name: string
          notes: string | null
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          admin_id: string
          branch_id?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          gstin?: string | null
          id?: string
          is_active?: boolean
          name: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          admin_id?: string
          branch_id?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          gstin?: string | null
          id?: string
          is_active?: boolean
          name?: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_suppliers_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      table_orders: {
        Row: {
          admin_id: string
          bill_id: string | null
          branch_id: string | null
          created_at: string | null
          customer_fcm_token: string | null
          customer_note: string | null
          eta_minutes: number | null
          eta_updated_at: string | null
          id: string
          is_billed: boolean | null
          items: NonNullable<Json>
          order_number: number
          order_scope: string
          prep_started_at: string | null
          seat_id: string | null
          seat_label: string | null
          session_id: string
          status: string
          table_number: string
          total_amount: number
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          bill_id?: string | null
          branch_id?: string | null
          created_at?: string | null
          customer_fcm_token?: string | null
          customer_note?: string | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_billed?: boolean | null
          items?: NonNullable<Json>
          order_number?: number
          order_scope?: string
          prep_started_at?: string | null
          seat_id?: string | null
          seat_label?: string | null
          session_id: string
          status?: string
          table_number: string
          total_amount?: number
          updated_at?: string | null
        }
        Update: {
          admin_id?: string
          bill_id?: string | null
          branch_id?: string | null
          created_at?: string | null
          customer_fcm_token?: string | null
          customer_note?: string | null
          eta_minutes?: number | null
          eta_updated_at?: string | null
          id?: string
          is_billed?: boolean | null
          items?: NonNullable<Json>
          order_number?: number
          order_scope?: string
          prep_started_at?: string | null
          seat_id?: string | null
          seat_label?: string | null
          session_id?: string
          status?: string
          table_number?: string
          total_amount?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_table_orders_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "table_orders_bill_id_fkey"
            columns: ["bill_id"]
            isOneToOne: false
            referencedRelation: "bills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "table_orders_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      table_reservations: {
        Row: {
          admin_id: string | null
          advance_amount: number | null
          branch_id: string | null
          created_at: string | null
          customer_name: string
          customer_phone: string
          guest_count: number | null
          id: string
          notes: string | null
          reservation_date: string
          reservation_time: string
          status: string | null
          table_number: string
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          advance_amount?: number | null
          branch_id?: string | null
          created_at?: string | null
          customer_name: string
          customer_phone: string
          guest_count?: number | null
          id?: string
          notes?: string | null
          reservation_date: string
          reservation_time: string
          status?: string | null
          table_number: string
        }
        Update: {
          admin_id?: string | null
          advance_amount?: number | null
          branch_id?: string | null
          created_at?: string | null
          customer_name?: string
          customer_phone?: string
          guest_count?: number | null
          id?: string
          notes?: string | null
          reservation_date?: string
          reservation_time?: string
          status?: string | null
          table_number?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_table_reservations_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      table_service_requests: {
        Row: {
          admin_id: string
          branch_id: string | null
          created_at: string | null
          id: string
          message: string | null
          request_type: string
          resolved_at: string | null
          resolved_by: string | null
          seat_id: string | null
          seat_label: string | null
          session_id: string
          status: string
          table_number: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          branch_id?: string | null
          created_at?: string | null
          id?: string
          message?: string | null
          request_type?: string
          resolved_at?: string | null
          resolved_by?: string | null
          seat_id?: string | null
          seat_label?: string | null
          session_id: string
          status?: string
          table_number: string
        }
        Update: {
          admin_id?: string
          branch_id?: string | null
          created_at?: string | null
          id?: string
          message?: string | null
          request_type?: string
          resolved_at?: string | null
          resolved_by?: string | null
          seat_id?: string | null
          seat_label?: string | null
          session_id?: string
          status?: string
          table_number?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_table_service_requests_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tables: {
        Row: {
          admin_id: string | null
          branch_id: string | null
          capacity: number | null
          created_at: string
          current_bill_id: string | null
          display_order: number | null
          floor_name: string | null
          has_seats: boolean
          height: number | null
          id: string
          is_active: boolean
          seat_configuration: Json | null
          seat_count: number | null
          seat_order_mode: string
          shape: string | null
          status: string
          table_name: string | null
          table_number: string
          updated_at: string
          width: number | null
          x_pos: number | null
          y_pos: number | null
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          branch_id?: string | null
          capacity?: number | null
          created_at?: string
          current_bill_id?: string | null
          display_order?: number | null
          floor_name?: string | null
          has_seats?: boolean
          height?: number | null
          id?: string
          is_active?: boolean
          seat_configuration?: Json | null
          seat_count?: number | null
          seat_order_mode?: string
          shape?: string | null
          status?: string
          table_name?: string | null
          table_number: string
          updated_at?: string
          width?: number | null
          x_pos?: number | null
          y_pos?: number | null
        }
        Update: {
          admin_id?: string | null
          branch_id?: string | null
          capacity?: number | null
          created_at?: string
          current_bill_id?: string | null
          display_order?: number | null
          floor_name?: string | null
          has_seats?: boolean
          height?: number | null
          id?: string
          is_active?: boolean
          seat_configuration?: Json | null
          seat_count?: number | null
          seat_order_mode?: string
          shape?: string | null
          status?: string
          table_name?: string | null
          table_number?: string
          updated_at?: string
          width?: number | null
          x_pos?: number | null
          y_pos?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_tables_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tables_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tables_current_bill_id_fkey"
            columns: ["current_bill_id"]
            isOneToOne: false
            referencedRelation: "bills"
            referencedColumns: ["id"]
          },
        ]
      }
      tax_rates: {
        Row: {
          admin_id: string
          branch_id: string | null
          cess_rate: number
          created_at: string
          hsn_code: string | null
          id: string
          is_active: boolean
          name: string
          rate: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          branch_id?: string | null
          cess_rate?: number
          created_at?: string
          hsn_code?: string | null
          id?: string
          is_active?: boolean
          name: string
          rate?: number
          updated_at?: string
        }
        Update: {
          admin_id?: string
          branch_id?: string | null
          cess_rate?: number
          created_at?: string
          hsn_code?: string | null
          id?: string
          is_active?: boolean
          name?: string
          rate?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_tax_rates_admin_id"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tax_rates_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      user_branches: {
        Row: {
          branch_id: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          branch_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          branch_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_branches_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      user_devices: {
        Row: {
          created_at: string
          device_token: string
          enabled: boolean
          fcm_muted: boolean | null
          id: string
          last_seen_at: string
          platform: string
          updated_at: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_token: string
          enabled?: boolean
          fcm_muted?: boolean | null
          id?: string
          last_seen_at?: string
          platform?: string
          updated_at?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          device_token?: string
          enabled?: boolean
          fcm_muted?: boolean | null
          id?: string
          last_seen_at?: string
          platform?: string
          updated_at?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_permissions: {
        Row: {
          created_at: string
          has_access: boolean
          id: string
          page_name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          has_access?: boolean
          id?: string
          page_name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          has_access?: boolean
          id?: string
          page_name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_preferences: {
        Row: {
          branch_id: string | null
          created_at: string
          id: string
          pos_view: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          created_at?: string
          id?: string
          pos_view?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          branch_id?: string | null
          created_at?: string
          id?: string
          pos_view?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      bills_history: {
        Row: {
          additional_charges: Json | null
          admin_id: string | null
          bill_no: string | null
          billing_type: string | null
          branch_id: string | null
          channel: string | null
          created_at: string | null
          created_by: string | null
          customer_gstin: string | null
          customer_mobile: string | null
          customer_phone: string | null
          date: string | null
          discount: number | null
          doctor_name: string | null
          due_amount: number | null
          eta_minutes: number | null
          eta_updated_at: string | null
          id: string | null
          is_archived: boolean | null
          is_deleted: boolean | null
          is_edited: boolean | null
          kitchen_status: string | null
          order_type: string | null
          paid_amount: number | null
          payment_details: Json | null
          payment_mode: Database["public"]["Enums"]["payment_method"] | null
          payment_status: string | null
          prescription_image_url: string | null
          provider_id: string | null
          round_off: number | null
          service_status: string | null
          status_updated_at: string | null
          table_no: string | null
          tax_summary: Json | null
          total_amount: number | null
          total_tax: number | null
          whatsapp_sent: boolean | null
          whatsapp_sent_at: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      admin_create_user: {
        Args: {
          p_address?: string
          p_admin_id?: string
          p_business_type?: string
          p_email: string
          p_hotel_name?: string
          p_mobile_number?: string
          p_name: string
          p_password: string
          p_role?: string
          p_shop_name?: string
        }
        Returns: Json
      }
      admin_delete_sub_user: {
        Args: { p_target_user_id: string }
        Returns: undefined
      }
      admin_purge_old_data: {
        Args: { p_before_date: string; p_confirm: string }
        Returns: Json
      }
      admin_send_custom_push: {
        Args: { p_body: string; p_target_user_id?: string; p_title: string }
        Returns: number
      }
      apply_stock_adjustment: {
        Args: {
          p_branch_id: string
          p_change_qty: number
          p_item_id: string
          p_notes: string
          p_reason: string
        }
        Returns: Json
      }
      archive_closed_bills: { Args: { p_limit?: number }; Returns: Json }
      bill_archive_eligible: {
        Args: {
          p_date: string
          p_due: number
          p_kitchen_status: string
          p_payment_status: string
          p_service_status: string
          p_today: string
        }
        Returns: boolean
      }
      calc_admin_branch_storage: { Args: { p_admin_id: string }; Returns: Json }
      calc_admin_storage_usage: { Args: { p_admin_id: string }; Returns: Json }
      can_read_report_bills: {
        Args: { p_admin_id: string; p_branch_id: string }
        Returns: boolean
      }
      cancel_subscription_plan_request: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      check_admin_storage_allowance: {
        Args: { p_admin_id: string }
        Returns: Json
      }
      check_auth_rate_limit: {
        Args: {
          p_action: string
          p_identifier: string
          p_max_attempts?: number
          p_window_seconds?: number
        }
        Returns: Json
      }
      check_service_request_rate_limit: {
        Args: { p_admin_id: string; p_table_number: string }
        Returns: boolean
      }
      check_table_order_rate_limit: {
        Args: {
          p_admin_id: string
          p_session_id: string
          p_table_number: string
        }
        Returns: boolean
      }
      claim_push_batch: {
        Args: { p_limit?: number }
        Returns: {
          attempts: number
          body: string
          claim_id: string | null
          claimed_at: string | null
          created_at: string | null
          data: Json | null
          fcm_result: Json | null
          id: string
          next_attempt_at: string
          processed: boolean | null
          title: string
          token: string | null
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "push_queue"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_push_queue: {
        Args: { batch_size?: number }
        Returns: {
          attempts: number
          body: string
          claim_id: string | null
          claimed_at: string | null
          created_at: string | null
          data: Json | null
          fcm_result: Json | null
          id: string
          next_attempt_at: string
          processed: boolean | null
          title: string
          token: string | null
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "push_queue"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      clear_auth_rate_limit: {
        Args: { p_action: string; p_identifier: string }
        Returns: undefined
      }
      confirm_shift_float: { Args: { p_shift_id: string }; Returns: Json }
      copy_items_to_branch: {
        Args: {
          p_item_ids?: string[]
          p_source_branch_id: string
          p_target_branch_id: string
        }
        Returns: number
      }
      create_bill_transaction:
        | {
            Args: {
              p_additional_charges: Json
              p_bill_no: string
              p_created_by: string
              p_date: string
              p_discount: number
              p_items: Json
              p_payment_details: Json
              p_payment_mode: Database["public"]["Enums"]["payment_method"]
              p_total_amount: number
            }
            Returns: Json
          }
        | {
            Args: {
              p_bill_no: string
              p_discount: number
              p_items: Json
              p_payment_details?: Json
              p_payment_mode: Database["public"]["Enums"]["payment_method"]
              p_table_id?: string
              p_user_id: string
            }
            Returns: Json
          }
        | {
            Args: {
              p_bill_no: string
              p_branch_id?: string
              p_discount: number
              p_items: Json
              p_payment_details?: Json
              p_payment_mode: Database["public"]["Enums"]["payment_method"]
              p_table_id?: string
              p_user_id: string
            }
            Returns: Json
          }
      create_purchase_return: {
        Args: {
          p_lines: Json
          p_notes: string
          p_purchase_id: string
          p_reason: string
          p_return_date: string
          p_supplier_id: string
        }
        Returns: Json
      }
      create_purchase_transaction: {
        Args: {
          p_invoice_no: string
          p_lines: Json
          p_notes: string
          p_purchase_date: string
          p_supplier_id: string
        }
        Returns: Json
      }
      create_stock_transfer: {
        Args: {
          p_from_branch_id: string
          p_lines: Json
          p_notes: string
          p_to_branch_id: string
          p_transfer_date: string
        }
        Returns: Json
      }
      decide_subscription_plan_request: {
        Args: { p_approve: boolean; p_note?: string; p_request_id: string }
        Returns: undefined
      }
      dispatch_client_webhook: {
        Args: {
          p_admin_id: string
          p_branch_id: string
          p_event: string
          p_payload: Json
        }
        Returns: undefined
      }
      finish_push_attempt: {
        Args: {
          p_claim_id: string
          p_id: string
          p_result: Json
          p_retry: boolean
        }
        Returns: undefined
      }
      fire_antitheft_alert: {
        Args: {
          p_admin_id: string
          p_alert_type: string
          p_amount: number
          p_bill_id: string
          p_bill_no: string
          p_body: string
          p_branch_id: string
          p_cashier_name: string
          p_cashier_uid: string
          p_details?: Json
          p_severity: string
          p_title: string
        }
        Returns: undefined
      }
      generate_daily_summaries: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      generate_slow_day_alerts: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      get_active_remote_order_for_device: {
        Args: { p_admin_id: string; p_branch_id: string; p_device_id: string }
        Returns: Json
      }
      get_all_users_for_super_admin: {
        Args: Record<PropertyKey, never>
        Returns: {
          address: string
          admin_id: string
          admin_name: string
          created_at: string
          email: string
          hotel_name: string
          last_login: string
          login_count: number
          mobile_number: string
          name: string
          profile_id: string
          role: string
          shop_name: string
          status: string
          user_id: string
        }[]
      }
      get_app_support_info: {
        Args: Record<PropertyKey, never>
        Returns: {
          show_support_custom: boolean
          show_support_email: boolean
          show_support_phone: boolean
          show_support_whatsapp: boolean
          support_custom_details: string
          support_email: string
          support_phone: string
          support_whatsapp: string
        }[]
      }
      get_backend_health: { Args: Record<PropertyKey, never>; Returns: Json }
      get_backup_cron_status: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_bill_archive_status: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_bill_number_seed: { Args: { p_since?: string }; Returns: Json }
      get_branch_scoped_shop_settings: {
        Args: { p_branch_id: string; p_user_id: string }
        Returns: {
          address: string | null
          allow_void_bills: boolean | null
          antitheft_bill_edit: boolean | null
          antitheft_cash_drawer: boolean | null
          antitheft_discount_threshold_amt: number | null
          antitheft_discount_threshold_pct: number | null
          antitheft_enabled: boolean | null
          antitheft_high_discount: boolean | null
          antitheft_kot_item_delete: boolean | null
          antitheft_shift_variance: boolean | null
          antitheft_shift_variance_amt: number | null
          antitheft_void_after_kot: boolean | null
          auto_cut: boolean
          auto_report_enabled: boolean | null
          auto_report_time: string | null
          bill_bottom_text: string | null
          bill_font_family: string | null
          bill_font_scale: number | null
          branch_id: string | null
          business_type: string
          calci_billing_enabled: boolean | null
          calci_shortcodes: Json | null
          chatbot_enabled: boolean
          chatbot_greeting: string | null
          composition_rate: number | null
          contact_number: string | null
          cover_photo_url: string | null
          created_at: string | null
          daily_summary_time: string | null
          default_cooking_time_mins: number
          default_order_type: string | null
          default_payment_gateway: string | null
          delivery_fee_base: number | null
          delivery_fee_flat: number | null
          delivery_fee_free_km: number | null
          delivery_fee_mode: string | null
          delivery_fee_per_km: number | null
          facebook: string | null
          fcm_enabled: boolean | null
          fcm_unlocked: boolean | null
          ga_measurement_id: string | null
          google_review_url: string | null
          gst_enabled: boolean | null
          gstin: string | null
          id: string
          instagram: string | null
          is_composition_scheme: boolean | null
          khata_billing_enabled: boolean | null
          khata_dues_alert_enabled: boolean | null
          khata_dues_threshold: number | null
          kitchen_busy_buffer_mins: number
          kitchen_busy_until: string | null
          live_bill_push_enabled: boolean | null
          live_bill_push_unlocked: boolean | null
          logo_url: string | null
          low_stock_notification_enabled: boolean | null
          loyalty_earn_per_rupee: number | null
          loyalty_enabled: boolean | null
          loyalty_redeem_rate: number | null
          max_delivery_radius_km: number | null
          menu_ai_features_enabled: boolean | null
          menu_background_color: string | null
          menu_border_radius: string | null
          menu_font_family: string | null
          menu_glassmorphism: boolean | null
          menu_items_per_row: number | null
          menu_layout_style: string | null
          menu_primary_color: string | null
          menu_secondary_color: string | null
          menu_show_address: boolean | null
          menu_show_category_header: boolean | null
          menu_show_phone: boolean | null
          menu_show_shop_name: boolean | null
          menu_slug: string | null
          menu_text_color: string | null
          meta_pixel_id: string | null
          native_app_unlocked: boolean | null
          offline_grace_days: number | null
          operating_hours: Json | null
          packaging_fee_mode: string | null
          packaging_fee_value: number | null
          portal_theme_id: string | null
          printer_width: string | null
          promo_reel_image_url: string | null
          promo_reel_url: string | null
          pwa_enabled: boolean
          qr_payment_enabled: boolean
          quick_bill_enabled: boolean | null
          receipt_qr_enabled: boolean
          receipt_qr_type: string | null
          remote_order_flow: string | null
          remote_order_modes: string | null
          remote_ordering_enabled: boolean | null
          remote_ordering_paused: boolean | null
          remote_payment_methods: string
          require_payment_before_order: boolean | null
          require_payment_before_table_order: boolean | null
          revenue_milestone_amount: number | null
          revenue_milestone_enabled: boolean | null
          shift_management_enabled: boolean | null
          shift_management_unlocked: boolean | null
          shift_mode: string | null
          shop_latitude: number | null
          shop_longitude: number | null
          shop_name: string | null
          show_facebook: boolean | null
          show_instagram: boolean | null
          show_order_type: boolean | null
          show_whatsapp: boolean | null
          slow_day_alert_enabled: boolean | null
          slow_day_alert_hour: number | null
          store_status_override: string | null
          surge_fee_amount: number | null
          surge_fee_enabled: boolean | null
          table_qr_protection: string | null
          telegram: string | null
          tipping_enabled: boolean | null
          updated_at: string | null
          upi_id: string | null
          upi_name: string | null
          user_id: string
          visible_nav_pages: string[] | null
          whatsapp: string | null
          whatsapp_auto_send_payment_link: boolean
          whatsapp_bill_share_enabled: boolean | null
          whatsapp_business_api_enabled: boolean | null
          whatsapp_nightly_phone: string | null
          whatsapp_nightly_summary: boolean | null
          whatsapp_nightly_time: string | null
          whatsapp_order_number: string | null
          whatsapp_ordering_enabled: boolean
          whatsapp_ordering_mode: string
          whatsapp_share_mode: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "shop_settings"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_customer_favourite_items: { Args: { p_phone: string }; Returns: Json }
      get_gateway_channels: { Args: Record<PropertyKey, never>; Returns: Json }
      get_internal_secret: { Args: { p_name: string }; Returns: string }
      get_item_sales_lines: {
        Args: {
          p_branch_id?: string
          p_date?: string
          p_from?: string
          p_include_deleted?: boolean
          p_to?: string
        }
        Returns: Json
      }
      get_kitchen_bills: {
        Args: { p_branch_id?: string; p_date: string }
        Returns: Json
      }
      get_my_admin_id: { Args: Record<PropertyKey, never>; Returns: string }
      get_my_auth_providers: {
        Args: Record<PropertyKey, never>
        Returns: {
          last_used_at: string
          linked_at: string
          metadata: Json
          provider: string
          provider_uid: string
        }[]
      }
      get_my_permissions: {
        Args: Record<PropertyKey, never>
        Returns: {
          has_access: boolean
          page_name: string
        }[]
      }
      get_my_profile_id: { Args: Record<PropertyKey, never>; Returns: string }
      get_my_role: { Args: Record<PropertyKey, never>; Returns: string }
      get_my_security_epoch: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      get_next_remote_order_number: {
        Args: { p_admin_id: string; p_branch_id: string }
        Returns: string
      }
      get_platform_payment_settings: {
        Args: Record<PropertyKey, never>
        Returns: {
          default_amount: number
          payment_instructions: string
          upi_id: string
          upi_qr_image_url: string
        }[]
      }
      get_popular_order_items: { Args: { p_limit?: number }; Returns: Json }
      get_public_feedback_form: { Args: { p_slug: string }; Returns: Json }
      get_public_item_categories: {
        Args: { p_admin_id: string }
        Returns: {
          branch_id: string
          id: string
          name: string
        }[]
      }
      get_public_landing_config: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_public_legal_content: {
        Args: Record<PropertyKey, never>
        Returns: {
          terms_and_conditions: string
          updated_at: string
        }[]
      }
      get_public_menu_categories: {
        Args: { p_admin_id: string; p_branch_id?: string }
        Returns: {
          branch_id: string
          id: string
          name: string
        }[]
      }
      get_public_menu_items: {
        Args: { p_admin_id: string; p_branch_id?: string }
        Returns: {
          base_value: number
          branch_id: string
          category: string
          cooking_time_mins: number
          id: string
          image_url: string
          is_active: boolean
          is_saleable: boolean
          is_tax_inclusive: boolean
          media_type: string
          name: string
          price: number
          tax_rate_id: string
          unit: string
          video_url: string
        }[]
      }
      get_public_prep_config: {
        Args: { p_admin_id: string; p_branch_id?: string }
        Returns: Json
      }
      get_public_promo_banners: {
        Args: { p_admin_id: string; p_branch_id?: string }
        Returns: {
          bg_color: string
          branch_id: string
          description: string
          display_order: number
          id: string
          image_url: string
          is_text_only: boolean
          link_url: string
          text_color: string
          title: string
        }[]
      }
      get_public_session_orders: {
        Args: { p_admin_id: string; p_branch_id: string; p_session_id: string }
        Returns: {
          created_at: string
          customer_note: string
          eta_minutes: number
          eta_updated_at: string
          id: string
          is_billed: boolean
          items: Json
          order_number: number
          prep_started_at: string
          status: string
          total_amount: number
        }[]
      }
      get_public_shop_settings: { Args: { p_user_id: string }; Returns: Json }
      get_public_shop_settings_by_profile: {
        Args: { p_profile_id: string }
        Returns: Json
      }
      get_public_shop_settings_for_branch: {
        Args: { p_admin_id: string; p_branch_id: string }
        Returns: Json
      }
      get_public_table_seats: {
        Args: {
          p_admin_id: string
          p_branch_id?: string
          p_table_number: string
        }
        Returns: {
          capacity: number
          has_seats: boolean
          seat_configuration: Json
          seat_count: number
          seat_order_mode: string
          status: string
          table_name: string
          table_number: string
        }[]
      }
      get_public_tax_rates: {
        Args: { p_admin_id: string; p_branch_id?: string }
        Returns: {
          cess_rate: number
          id: string
          name: string
          rate: number
        }[]
      }
      get_public_tokens: {
        Args: { p_display_key: string }
        Returns: {
          bill_no: string
          created_at: string
          id: string
          kitchen_status: string
        }[]
      }
      get_public_watermark_info: {
        Args: Record<PropertyKey, never>
        Returns: {
          powered_by_contact: string
          show_powered_by_watermark: boolean
        }[]
      }
      get_push_gate: {
        Args: Record<PropertyKey, never>
        Returns: {
          enabled: boolean
          unlocked: boolean
        }[]
      }
      get_remote_order_for_device: {
        Args: { p_device_id: string; p_order_id: string }
        Returns: Json
      }
      get_service_bills: {
        Args: { p_branch_id?: string; p_date: string; p_recent_since?: string }
        Returns: Json
      }
      get_shift_cash_paid_out: {
        Args: { p_branch_id: string; p_date?: string; p_since?: string }
        Returns: number
      }
      get_shift_sales_tally: {
        Args: { p_branch_id: string; p_date?: string; p_shift_id?: string }
        Returns: Json
      }
      get_signup_enabled: { Args: Record<PropertyKey, never>; Returns: boolean }
      get_table_last_bill_kot: { Args: { p_table_no: string }; Returns: Json }
      get_token_bills: {
        Args: {
          p_branch_id?: string
          p_date?: string
          p_open_only?: boolean
          p_since?: string
        }
        Returns: Json
      }
      get_token_display_key: { Args: { p_rotate?: boolean }; Returns: string }
      get_user_admin_id: { Args: Record<PropertyKey, never>; Returns: string }
      has_branch_read_access: {
        Args: { target_admin_id: string; target_branch_id: string }
        Returns: boolean
      }
      has_branch_write_access: {
        Args: { target_admin_id: string; target_branch_id: string }
        Returns: boolean
      }
      has_page_permission: {
        Args: { _page_name: string; _user_id: string }
        Returns: boolean
      }
      has_report_pin: { Args: { p_branch_id: string }; Returns: boolean }
      is_admin_or_super: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_device_blocked: {
        Args: { p_admin_id: string; p_device_id: string }
        Returns: boolean
      }
      is_public_ordering_enabled: {
        Args: { p_admin_id: string }
        Returns: boolean
      }
      is_super_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_user_allowed_to_login: {
        Args: { p_user_id: string }
        Returns: {
          allowed: boolean
          reason: string
        }[]
      }
      link_auth_provider: {
        Args: { p_metadata?: Json; p_provider: string; p_provider_uid: string }
        Returns: Json
      }
      log_security_event: {
        Args: {
          p_action: string
          p_details?: Json
          p_event_type: string
          p_severity?: string
          p_target_record_id?: string
          p_target_table?: string
        }
        Returns: string
      }
      notify_by_permission: {
        Args: {
          p_admin_id: string
          p_body: string
          p_branch_id: string
          p_data?: Json
          p_include_admin?: boolean
          p_required_page: string
          p_title: string
        }
        Returns: undefined
      }
      prepare_bill_archive_month: {
        Args: { p_month: string }
        Returns: undefined
      }
      preview_bill_archive: {
        Args: { p_month: string }
        Returns: {
          eligible_unlinked: number
          linked_blockers: number
          month_start: string
          old_bills: number
          settled_completed: number
        }[]
      }
      process_remote_order_auto_settle: {
        Args: { p_order_id: string }
        Returns: Json
      }
      prune_diagnostic_tables: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      public_place_remote_order: { Args: { p_order: Json }; Returns: Json }
      public_place_table_order:
        | {
            Args: {
              p_admin_id: string
              p_branch_id: string
              p_customer_note: string
              p_items: Json
              p_order_number: number
              p_order_scope: string
              p_seat_id: string
              p_session_id: string
              p_table_number: string
              p_total_amount: number
            }
            Returns: Json
          }
        | {
            Args: {
              p_admin_id: string
              p_branch_id: string
              p_customer_fcm_token?: string
              p_customer_note: string
              p_items: Json
              p_order_number: number
              p_order_scope: string
              p_seat_id: string
              p_session_id: string
              p_table_number: string
              p_total_amount: number
            }
            Returns: Json
          }
      public_rate_limit_hit: {
        Args: {
          p_admin_id?: string
          p_key: string
          p_max: number
          p_scope: string
          p_window_seconds: number
        }
        Returns: boolean
      }
      public_update_table_status: {
        Args: { p_admin_id: string; p_status: string; p_table_no: string }
        Returns: undefined
      }
      public_upsert_customer: {
        Args: {
          p_admin_id: string
          p_branch_id: string
          p_name: string
          p_phone: string
        }
        Returns: undefined
      }
      raise_admin_storage_alerts: {
        Args: { p_admin_id: string }
        Returns: number
      }
      record_safe_drop: {
        Args: {
          p_amount: number
          p_note?: string
          p_shift_id: string
          p_taken_by: string
        }
        Returns: string
      }
      register_device_token: {
        Args: { p_platform?: string; p_token: string; p_user_agent?: string }
        Returns: undefined
      }
      report_antitheft_event: {
        Args: {
          p_alert_type: string
          p_amount?: number
          p_bill_id?: string
          p_bill_no?: string
          p_branch_id?: string
          p_details?: Json
        }
        Returns: undefined
      }
      report_counter_connection: {
        Args: { p_device_id: string; p_device_label: string }
        Returns: undefined
      }
      request_subscription_plan: {
        Args: { p_plan_id: string }
        Returns: string
      }
      resolve_branch_menu: {
        Args: { p_branch_code: string; p_shop_slug: string }
        Returns: {
          admin_id: string
          branch_id: string
        }[]
      }
      resolve_menu_slug: { Args: { p_slug: string }; Returns: string }
      resolve_menu_target: {
        Args: { p_slug: string }
        Returns: {
          admin_id: string
          branch_id: string
        }[]
      }
      resolve_profile_by_provider: {
        Args: { p_provider: string; p_provider_uid: string }
        Returns: string
      }
      resolve_public_payment_settings: {
        Args: { p_admin_id: string; p_branch_id: string }
        Returns: {
          payment_methods: string
          upi_id: string
        }[]
      }
      run_process_push_queue: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      secure_create_bill:
        | {
            Args: {
              p_additional_charges?: Json
              p_admin_id: string
              p_bill_no?: string
              p_billing_type?: string
              p_branch_id?: string
              p_customer_name?: string
              p_customer_phone?: string
              p_discount?: number
              p_gst_amount?: number
              p_gst_details?: Json
              p_items?: Json
              p_kitchen_status?: string
              p_notes?: string
              p_order_type?: string
              p_payment_mode?: string
              p_service_status?: string
              p_subtotal?: number
              p_total?: number
            }
            Returns: Json
          }
        | { Args: { p_bill_payload: Json; p_cart_items: Json }; Returns: Json }
      secure_update_bill: {
        Args: { p_bill: Json; p_bill_id: string; p_items: Json }
        Returns: Json
      }
      seed_branch_defaults: {
        Args: { p_source_branch_id?: string; p_target_branch_id: string }
        Returns: Json
      }
      set_bill_order_status: {
        Args: {
          p_bill_id: string
          p_eta_minutes?: number
          p_kitchen_status?: string
          p_service_status?: string
          p_touch_status_time?: boolean
        }
        Returns: boolean
      }
      set_report_pin: {
        Args: { p_branch_id: string; p_pin: string }
        Returns: boolean
      }
      submit_public_feedback: {
        Args: {
          p_customer_name: string
          p_mobile: string
          p_responses: Json
          p_session_id: string
          p_slug: string
          p_user_agent: string
        }
        Returns: Json
      }
      submit_remote_order_feedback: {
        Args: {
          p_device_id: string
          p_feedback: string
          p_order_id: string
          p_rating: number
        }
        Returns: boolean
      }
      super_admin_delete_client: {
        Args: { p_target_admin_id: string }
        Returns: undefined
      }
      super_admin_list_webhook_destinations: {
        Args: Record<PropertyKey, never>
        Returns: {
          approved: boolean
          endpoint_id: string
          requested_at: string
          shop_name: string
          url: string
        }[]
      }
      super_admin_set_webhook_destination: {
        Args: { p_approve: boolean; p_endpoint_id: string; p_url: string }
        Returns: boolean
      }
      sweep_admin_storage_alerts: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      tenant_subscription_active: {
        Args: { p_admin_id: string }
        Returns: boolean
      }
      unlink_auth_provider: { Args: { p_provider: string }; Returns: Json }
      unregister_device_token: { Args: { p_token: string }; Returns: undefined }
      user_has_branch_access: {
        Args: { p_branch_id: string }
        Returns: boolean
      }
      vault_read_secret: { Args: { secret_name: string }; Returns: string }
      verify_report_pin: {
        Args: { p_branch_id: string; p_pin: string }
        Returns: boolean
      }
      void_purchase_transaction: {
        Args: { p_purchase_id: string; p_reason?: string }
        Returns: Json
      }
    }
    Enums: {
      app_role: "admin" | "user" | "super_admin"
      payment_method: "cash" | "upi" | "card" | "other"
      payment_mode: "cash" | "card" | "upi" | "online"
      service_status:
        | "pending"
        | "preparing"
        | "ready"
        | "served"
        | "completed"
        | "rejected"
      user_status: "active" | "paused" | "deleted"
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
      app_role: ["admin", "user", "super_admin"],
      payment_method: ["cash", "upi", "card", "other"],
      payment_mode: ["cash", "card", "upi", "online"],
      service_status: [
        "pending",
        "preparing",
        "ready",
        "served",
        "completed",
        "rejected",
      ],
      user_status: ["active", "paused", "deleted"],
    },
  },
} as const
