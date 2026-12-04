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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      ad_contents: {
        Row: {
          ad_id: number
          attribution_pct: number | null
          content_id: number
          created_at: string | null
          id: number
          note: string | null
        }
        ComputedFields: never
        Insert: {
          ad_id: number
          attribution_pct?: number | null
          content_id: number
          created_at?: string | null
          id?: number
          note?: string | null
        }
        Update: {
          ad_id?: number
          attribution_pct?: number | null
          content_id?: number
          created_at?: string | null
          id?: number
          note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ad_contents_ad_id_fkey"
            columns: ["ad_id"]
            isOneToOne: false
            referencedRelation: "ads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ad_contents_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "contents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ad_contents_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "v_content_roi"
            referencedColumns: ["content_id"]
          },
        ]
      }
      ads: {
        Row: {
          budget_adjustment: number | null
          budget_allocated: number | null
          budget_approved: number | null
          budget_remaining: number | null
          budget_spent: number | null
          budget_total: number | null
          campaign_name: string
          channel: string | null
          clicks: number | null
          content_ref: string | null
          cpl: number | null
          created_at: string | null
          end_date: string | null
          id: number
          leads: number | null
          managed_by: string | null
          managed_by_id: string | null
          month: string
          next_action: string | null
          product_id: string
          reach: number | null
          result_notes: string | null
          roas: number | null
          sales_amount: number | null
          start_date: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          budget_adjustment?: number | null
          budget_allocated?: number | null
          budget_approved?: number | null
          budget_remaining?: never
          budget_spent?: number | null
          budget_total?: never
          campaign_name: string
          channel?: string | null
          clicks?: number | null
          content_ref?: string | null
          cpl?: never
          created_at?: string | null
          end_date?: string | null
          id?: number
          leads?: number | null
          managed_by?: string | null
          managed_by_id?: string | null
          month: string
          next_action?: string | null
          product_id: string
          reach?: number | null
          result_notes?: string | null
          roas?: never
          sales_amount?: number | null
          start_date?: string | null
          updated_at?: string | null
        }
        Update: {
          budget_adjustment?: number | null
          budget_allocated?: number | null
          budget_approved?: number | null
          budget_remaining?: never
          budget_spent?: number | null
          budget_total?: never
          campaign_name?: string
          channel?: string | null
          clicks?: number | null
          content_ref?: string | null
          cpl?: never
          created_at?: string | null
          end_date?: string | null
          id?: number
          leads?: number | null
          managed_by?: string | null
          managed_by_id?: string | null
          month?: string
          next_action?: string | null
          product_id?: string
          reach?: number | null
          result_notes?: string | null
          roas?: never
          sales_amount?: number | null
          start_date?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ads_managed_by_id_fkey"
            columns: ["managed_by_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ads_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["product_id"]
          },
        ]
      }
      app_settings: {
        Row: {
          description: string | null
          key: string
          updated_at: string | null
          updated_by: string | null
          value: string | null
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          key: string
          updated_at?: string | null
          updated_by?: string | null
          value?: string | null
        }
        Update: {
          description?: string | null
          key?: string
          updated_at?: string | null
          updated_by?: string | null
          value?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "app_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string | null
          id: number
          name: string
          sort_order: number
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: number
          name: string
          sort_order?: number
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: number
          name?: string
          sort_order?: number
          updated_at?: string | null
        }
        Relationships: []
      }
      content_assets: {
        Row: {
          asset_type: string
          category: string
          content_id: number
          created_at: string
          file_size: number | null
          id: number
          label: string | null
          mime_type: string | null
          sort_order: number
          storage_path: string | null
          uploaded_by: string | null
          url: string
        }
        ComputedFields: never
        Insert: {
          asset_type?: string
          category?: string
          content_id: number
          created_at?: string
          file_size?: number | null
          id?: number
          label?: string | null
          mime_type?: string | null
          sort_order?: number
          storage_path?: string | null
          uploaded_by?: string | null
          url: string
        }
        Update: {
          asset_type?: string
          category?: string
          content_id?: number
          created_at?: string
          file_size?: number | null
          id?: number
          label?: string | null
          mime_type?: string | null
          sort_order?: number
          storage_path?: string | null
          uploaded_by?: string | null
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_assets_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "contents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_assets_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "v_content_roi"
            referencedColumns: ["content_id"]
          },
          {
            foreignKeyName: "content_assets_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      content_assignment_log: {
        Row: {
          assigned_at: string
          assigned_by_id: string | null
          assigned_by_name: string | null
          assigned_to_id: string | null
          assigned_to_name: string | null
          content_id: number
          id: number
          note: string | null
          role: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string
          assigned_by_id?: string | null
          assigned_by_name?: string | null
          assigned_to_id?: string | null
          assigned_to_name?: string | null
          content_id: number
          id?: number
          note?: string | null
          role: string
        }
        Update: {
          assigned_at?: string
          assigned_by_id?: string | null
          assigned_by_name?: string | null
          assigned_to_id?: string | null
          assigned_to_name?: string | null
          content_id?: number
          id?: number
          note?: string | null
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_assignment_log_assigned_by_id_fkey"
            columns: ["assigned_by_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_assignment_log_assigned_to_id_fkey"
            columns: ["assigned_to_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_assignment_log_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "contents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_assignment_log_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "v_content_roi"
            referencedColumns: ["content_id"]
          },
        ]
      }
      content_types: {
        Row: {
          color: string
          created_at: string | null
          id: number
          name: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string | null
          id?: number
          name: string
          sort_order?: number
        }
        Update: {
          color?: string
          created_at?: string | null
          id?: number
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      contents: {
        Row: {
          acknowledged_at: string | null
          acknowledged_by: string | null
          actual_post_date: string | null
          actual_submit_date: string | null
          approved_at: string | null
          approver: string | null
          approver_id: string | null
          assigned_date: string | null
          assigned_to: string | null
          assigned_to_id: string | null
          channel: string | null
          created_at: string | null
          cta: string | null
          deadline: string | null
          extra_approver_ids: string[]
          extra_approvers: string[]
          extra_assignee_ids: string[]
          extra_assignees: string[]
          file_link: string | null
          file_reference: string | null
          format_size: string | null
          hook: string | null
          id: number
          issues: string | null
          message: string | null
          objective: string | null
          post_link: string | null
          poster: string | null
          poster_id: string | null
          producer: string | null
          producer_id: string | null
          product_id: string
          production_cost: number | null
          scheduled_post_date: string | null
          seq: number
          status: string | null
          title: string
          type: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          actual_post_date?: string | null
          actual_submit_date?: string | null
          approved_at?: string | null
          approver?: string | null
          approver_id?: string | null
          assigned_date?: string | null
          assigned_to?: string | null
          assigned_to_id?: string | null
          channel?: string | null
          created_at?: string | null
          cta?: string | null
          deadline?: string | null
          extra_approver_ids?: string[]
          extra_approvers?: string[]
          extra_assignee_ids?: string[]
          extra_assignees?: string[]
          file_link?: string | null
          file_reference?: string | null
          format_size?: string | null
          hook?: string | null
          id?: number
          issues?: string | null
          message?: string | null
          objective?: string | null
          post_link?: string | null
          poster?: string | null
          poster_id?: string | null
          producer?: string | null
          producer_id?: string | null
          product_id: string
          production_cost?: number | null
          scheduled_post_date?: string | null
          seq: number
          status?: string | null
          title: string
          type: string
          updated_at?: string | null
        }
        Update: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          actual_post_date?: string | null
          actual_submit_date?: string | null
          approved_at?: string | null
          approver?: string | null
          approver_id?: string | null
          assigned_date?: string | null
          assigned_to?: string | null
          assigned_to_id?: string | null
          channel?: string | null
          created_at?: string | null
          cta?: string | null
          deadline?: string | null
          extra_approver_ids?: string[]
          extra_approvers?: string[]
          extra_assignee_ids?: string[]
          extra_assignees?: string[]
          file_link?: string | null
          file_reference?: string | null
          format_size?: string | null
          hook?: string | null
          id?: number
          issues?: string | null
          message?: string | null
          objective?: string | null
          post_link?: string | null
          poster?: string | null
          poster_id?: string | null
          producer?: string | null
          producer_id?: string | null
          product_id?: string
          production_cost?: number | null
          scheduled_post_date?: string | null
          seq?: number
          status?: string | null
          title?: string
          type?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contents_acknowledged_by_fkey"
            columns: ["acknowledged_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contents_approver_id_fkey"
            columns: ["approver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contents_assigned_to_id_fkey"
            columns: ["assigned_to_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contents_poster_id_fkey"
            columns: ["poster_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contents_producer_id_fkey"
            columns: ["producer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contents_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["product_id"]
          },
        ]
      }
      customers: {
        Row: {
          address: string | null
          allergies: string | null
          blood_type: string | null
          chronic_diseases: string | null
          consent_at: string | null
          consent_given: boolean
          created_at: string
          created_by: string | null
          dob: string | null
          email: string | null
          first_name: string
          gender: string | null
          hn: string | null
          id: number
          id_card: string | null
          last_name: string
          line_id: string | null
          nickname: string | null
          notes: string | null
          phone: string | null
          tags: string[] | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          allergies?: string | null
          blood_type?: string | null
          chronic_diseases?: string | null
          consent_at?: string | null
          consent_given?: boolean
          created_at?: string
          created_by?: string | null
          dob?: string | null
          email?: string | null
          first_name: string
          gender?: string | null
          hn?: string | null
          id?: number
          id_card?: string | null
          last_name: string
          line_id?: string | null
          nickname?: string | null
          notes?: string | null
          phone?: string | null
          tags?: string[] | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          allergies?: string | null
          blood_type?: string | null
          chronic_diseases?: string | null
          consent_at?: string | null
          consent_given?: boolean
          created_at?: string
          created_by?: string | null
          dob?: string | null
          email?: string | null
          first_name?: string
          gender?: string | null
          hn?: string | null
          id?: number
          id_card?: string | null
          last_name?: string
          line_id?: string | null
          nickname?: string | null
          notes?: string | null
          phone?: string | null
          tags?: string[] | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customers_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          ad_id: number | null
          channel_in: string
          closed_at: string | null
          consent_at: string | null
          consent_given: boolean
          content_id: number | null
          created_at: string | null
          deal_amount: number | null
          id: number
          notes: string | null
          owner_id: string | null
          owner_name: string | null
          product_id: string
          sales_id: number | null
          status: string
          updated_at: string | null
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
        }
        ComputedFields: never
        Insert: {
          ad_id?: number | null
          channel_in?: string
          closed_at?: string | null
          consent_at?: string | null
          consent_given?: boolean
          content_id?: number | null
          created_at?: string | null
          deal_amount?: number | null
          id?: number
          notes?: string | null
          owner_id?: string | null
          owner_name?: string | null
          product_id: string
          sales_id?: number | null
          status?: string
          updated_at?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Update: {
          ad_id?: number | null
          channel_in?: string
          closed_at?: string | null
          consent_at?: string | null
          consent_given?: boolean
          content_id?: number | null
          created_at?: string | null
          deal_amount?: number | null
          id?: number
          notes?: string | null
          owner_id?: string | null
          owner_name?: string | null
          product_id?: string
          sales_id?: number | null
          status?: string
          updated_at?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "leads_ad_id_fkey"
            columns: ["ad_id"]
            isOneToOne: false
            referencedRelation: "ads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "contents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "v_content_roi"
            referencedColumns: ["content_id"]
          },
          {
            foreignKeyName: "leads_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "leads_sales_id_fkey"
            columns: ["sales_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_event_types: {
        Row: {
          available_variables: string[] | null
          category: string
          created_at: string | null
          default_audience_config: Json | null
          default_audience_type: string | null
          default_channels: string[] | null
          default_enabled: boolean | null
          default_priority: string | null
          default_visibility: string | null
          description: string | null
          display_name: string
          event_key: string
          template_english: string | null
          template_thai: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          available_variables?: string[] | null
          category: string
          created_at?: string | null
          default_audience_config?: Json | null
          default_audience_type?: string | null
          default_channels?: string[] | null
          default_enabled?: boolean | null
          default_priority?: string | null
          default_visibility?: string | null
          description?: string | null
          display_name: string
          event_key: string
          template_english?: string | null
          template_thai?: string | null
          updated_at?: string | null
        }
        Update: {
          available_variables?: string[] | null
          category?: string
          created_at?: string | null
          default_audience_config?: Json | null
          default_audience_type?: string | null
          default_channels?: string[] | null
          default_enabled?: boolean | null
          default_priority?: string | null
          default_visibility?: string | null
          description?: string | null
          display_name?: string
          event_key?: string
          template_english?: string | null
          template_thai?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      notification_role_defaults: {
        Row: {
          channels: string[] | null
          created_at: string | null
          event_key: string
          id: number
          priority: string | null
          role: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          channels?: string[] | null
          created_at?: string | null
          event_key: string
          id?: number
          priority?: string | null
          role: string
          updated_at?: string | null
        }
        Update: {
          channels?: string[] | null
          created_at?: string | null
          event_key?: string
          id?: number
          priority?: string | null
          role?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notification_role_defaults_event_key_fkey"
            columns: ["event_key"]
            isOneToOne: false
            referencedRelation: "notification_event_types"
            referencedColumns: ["event_key"]
          },
        ]
      }
      notification_rules: {
        Row: {
          audience_config: Json | null
          audience_type: string
          channels: string[] | null
          conditions: Json | null
          cooldown_seconds: number | null
          created_at: string | null
          digest_mode: string | null
          enabled: boolean | null
          event_key: string
          id: number
          locked: boolean | null
          priority: string | null
          template_override: string | null
          updated_at: string | null
          visibility: string | null
        }
        ComputedFields: never
        Insert: {
          audience_config?: Json | null
          audience_type?: string
          channels?: string[] | null
          conditions?: Json | null
          cooldown_seconds?: number | null
          created_at?: string | null
          digest_mode?: string | null
          enabled?: boolean | null
          event_key: string
          id?: number
          locked?: boolean | null
          priority?: string | null
          template_override?: string | null
          updated_at?: string | null
          visibility?: string | null
        }
        Update: {
          audience_config?: Json | null
          audience_type?: string
          channels?: string[] | null
          conditions?: Json | null
          cooldown_seconds?: number | null
          created_at?: string | null
          digest_mode?: string | null
          enabled?: boolean | null
          event_key?: string
          id?: number
          locked?: boolean | null
          priority?: string | null
          template_override?: string | null
          updated_at?: string | null
          visibility?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notification_rules_event_key_fkey"
            columns: ["event_key"]
            isOneToOne: true
            referencedRelation: "notification_event_types"
            referencedColumns: ["event_key"]
          },
        ]
      }
      notification_settings_audit: {
        Row: {
          affected_user_id: string | null
          after_value: Json | null
          before_value: Json | null
          change_reason: string | null
          change_type: string
          changed_by: string
          created_at: string | null
          event_key: string | null
          id: number
        }
        ComputedFields: never
        Insert: {
          affected_user_id?: string | null
          after_value?: Json | null
          before_value?: Json | null
          change_reason?: string | null
          change_type: string
          changed_by: string
          created_at?: string | null
          event_key?: string | null
          id?: number
        }
        Update: {
          affected_user_id?: string | null
          after_value?: Json | null
          before_value?: Json | null
          change_reason?: string | null
          change_type?: string
          changed_by?: string
          created_at?: string | null
          event_key?: string | null
          id?: number
        }
        Relationships: [
          {
            foreignKeyName: "notification_settings_audit_affected_user_id_fkey"
            columns: ["affected_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_settings_audit_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_user_prefs: {
        Row: {
          channels: string[] | null
          created_at: string | null
          device_config: Json | null
          enabled: boolean | null
          event_key: string
          id: number
          muted_brands: string[] | null
          muted_content_ids: number[] | null
          muted_until: string | null
          quiet_hours_end: string | null
          quiet_hours_start: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channels?: string[] | null
          created_at?: string | null
          device_config?: Json | null
          enabled?: boolean | null
          event_key: string
          id?: number
          muted_brands?: string[] | null
          muted_content_ids?: number[] | null
          muted_until?: string | null
          quiet_hours_end?: string | null
          quiet_hours_start?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          channels?: string[] | null
          created_at?: string | null
          device_config?: Json | null
          enabled?: boolean | null
          event_key?: string
          id?: number
          muted_brands?: string[] | null
          muted_content_ids?: number[] | null
          muted_until?: string | null
          quiet_hours_end?: string | null
          quiet_hours_start?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_user_prefs_event_key_fkey"
            columns: ["event_key"]
            isOneToOne: false
            referencedRelation: "notification_event_types"
            referencedColumns: ["event_key"]
          },
          {
            foreignKeyName: "notification_user_prefs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          action_label: string | null
          action_url: string | null
          audience_rule_snapshot: Json | null
          channels_sent: string[] | null
          created_at: string | null
          dismissed_at: string | null
          entity_id: number | null
          entity_type: string | null
          event_key: string
          id: number
          message: string
          priority: string | null
          read_at: string | null
          title: string
          user_id: string
          visibility: string | null
        }
        ComputedFields: never
        Insert: {
          action_label?: string | null
          action_url?: string | null
          audience_rule_snapshot?: Json | null
          channels_sent?: string[] | null
          created_at?: string | null
          dismissed_at?: string | null
          entity_id?: number | null
          entity_type?: string | null
          event_key: string
          id?: number
          message: string
          priority?: string | null
          read_at?: string | null
          title: string
          user_id: string
          visibility?: string | null
        }
        Update: {
          action_label?: string | null
          action_url?: string | null
          audience_rule_snapshot?: Json | null
          channels_sent?: string[] | null
          created_at?: string | null
          dismissed_at?: string | null
          entity_id?: number | null
          entity_type?: string | null
          event_key?: string
          id?: number
          message?: string
          priority?: string | null
          read_at?: string | null
          title?: string
          user_id?: string
          visibility?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notifications_event_key_fkey"
            columns: ["event_key"]
            isOneToOne: false
            referencedRelation: "notification_event_types"
            referencedColumns: ["event_key"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          amount_paid: number
          created_at: string
          customer_id: number | null
          discount: number
          id: number
          lead_id: number | null
          notes: string | null
          order_date: string
          paid_at: string | null
          payment_method: string
          payment_status: string
          product_id: string
          quantity: number
          receipt_number: string | null
          sale_period_id: number | null
          service_name: string
          staff_id: string | null
          staff_name: string | null
          total_amount: number | null
          unit_price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_paid?: number
          created_at?: string
          customer_id?: number | null
          discount?: number
          id?: number
          lead_id?: number | null
          notes?: string | null
          order_date?: string
          paid_at?: string | null
          payment_method?: string
          payment_status?: string
          product_id: string
          quantity?: number
          receipt_number?: string | null
          sale_period_id?: number | null
          service_name: string
          staff_id?: string | null
          staff_name?: string | null
          total_amount?: never
          unit_price?: number
          updated_at?: string
        }
        Update: {
          amount_paid?: number
          created_at?: string
          customer_id?: number | null
          discount?: number
          id?: number
          lead_id?: number | null
          notes?: string | null
          order_date?: string
          paid_at?: string | null
          payment_method?: string
          payment_status?: string
          product_id?: string
          quantity?: number
          receipt_number?: string | null
          sale_period_id?: number | null
          service_name?: string
          staff_id?: string | null
          staff_name?: string | null
          total_amount?: never
          unit_price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "orders_sale_period_id_fkey"
            columns: ["sale_period_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      product_briefs: {
        Row: {
          benefits: string | null
          brief_type: string
          competitors: string | null
          contact_channel: string | null
          created_at: string | null
          deliverables: string | null
          delivery: string | null
          evidence: string | null
          format: string | null
          highlights: string | null
          id: number
          instructors: string | null
          legal_info: string | null
          order_method: string | null
          packages: string | null
          payment_method: string | null
          price: string | null
          problem: string | null
          product_description: string | null
          product_id: string
          registration_link: string | null
          registration_period: string | null
          schedule: string | null
          target_audience: string | null
          topic: string | null
          updated_at: string | null
          usage_method: string | null
          warnings: string | null
          warranty: string | null
        }
        ComputedFields: never
        Insert: {
          benefits?: string | null
          brief_type: string
          competitors?: string | null
          contact_channel?: string | null
          created_at?: string | null
          deliverables?: string | null
          delivery?: string | null
          evidence?: string | null
          format?: string | null
          highlights?: string | null
          id?: number
          instructors?: string | null
          legal_info?: string | null
          order_method?: string | null
          packages?: string | null
          payment_method?: string | null
          price?: string | null
          problem?: string | null
          product_description?: string | null
          product_id: string
          registration_link?: string | null
          registration_period?: string | null
          schedule?: string | null
          target_audience?: string | null
          topic?: string | null
          updated_at?: string | null
          usage_method?: string | null
          warnings?: string | null
          warranty?: string | null
        }
        Update: {
          benefits?: string | null
          brief_type?: string
          competitors?: string | null
          contact_channel?: string | null
          created_at?: string | null
          deliverables?: string | null
          delivery?: string | null
          evidence?: string | null
          format?: string | null
          highlights?: string | null
          id?: number
          instructors?: string | null
          legal_info?: string | null
          order_method?: string | null
          packages?: string | null
          payment_method?: string | null
          price?: string | null
          problem?: string | null
          product_description?: string | null
          product_id?: string
          registration_link?: string | null
          registration_period?: string | null
          schedule?: string | null
          target_audience?: string | null
          topic?: string | null
          updated_at?: string | null
          usage_method?: string | null
          warnings?: string | null
          warranty?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_briefs_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["product_id"]
          },
        ]
      }
      product_features: {
        Row: {
          created_at: string | null
          id: number
          label: string
          product_id: string
          sort_order: number
          updated_at: string | null
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: number
          label: string
          product_id: string
          sort_order?: number
          updated_at?: string | null
          value?: string
        }
        Update: {
          created_at?: string | null
          id?: number
          label?: string
          product_id?: string
          sort_order?: number
          updated_at?: string | null
          value?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_features_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["product_id"]
          },
        ]
      }
      products: {
        Row: {
          brand: string | null
          business_type: string | null
          created_at: string | null
          created_by: string | null
          extra_owner_ids: string[]
          extra_owners: string[]
          id: number
          name: string
          notes: string | null
          owner: string | null
          owner_id: string | null
          product_id: string
          product_type: string | null
          start_date: string | null
          status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          brand?: string | null
          business_type?: string | null
          created_at?: string | null
          created_by?: string | null
          extra_owner_ids?: string[]
          extra_owners?: string[]
          id?: number
          name: string
          notes?: string | null
          owner?: string | null
          owner_id?: string | null
          product_id: string
          product_type?: string | null
          start_date?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          brand?: string | null
          business_type?: string | null
          created_at?: string | null
          created_by?: string | null
          extra_owner_ids?: string[]
          extra_owners?: string[]
          id?: number
          name?: string
          notes?: string | null
          owner?: string | null
          owner_id?: string | null
          product_id?: string
          product_type?: string | null
          start_date?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "products_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          approval_status: string
          approved_at: string | null
          approved_by: string | null
          avatar_url: string | null
          brand_access: string[] | null
          created_at: string | null
          email: string
          id: string
          name: string
          role: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          approval_status?: string
          approved_at?: string | null
          approved_by?: string | null
          avatar_url?: string | null
          brand_access?: string[] | null
          created_at?: string | null
          email: string
          id: string
          name: string
          role?: string
          updated_at?: string | null
        }
        Update: {
          approval_status?: string
          approved_at?: string | null
          approved_by?: string | null
          avatar_url?: string | null
          brand_access?: string[] | null
          created_at?: string | null
          email?: string
          id?: string
          name?: string
          role?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      report_schedules: {
        Row: {
          created_at: string
          created_by: string
          date_range_days: number
          format: string
          frequency: string
          id: number
          is_active: boolean
          last_sent_at: string | null
          name: string
          next_run_at: string | null
          product_filter: string[] | null
          recipients: string[]
          schedule_day: number | null
          schedule_time: string
          sections: string[]
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          date_range_days?: number
          format?: string
          frequency?: string
          id?: number
          is_active?: boolean
          last_sent_at?: string | null
          name: string
          next_run_at?: string | null
          product_filter?: string[] | null
          recipients?: string[]
          schedule_day?: number | null
          schedule_time?: string
          sections?: string[]
          timezone?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          date_range_days?: number
          format?: string
          frequency?: string
          id?: number
          is_active?: boolean
          last_sent_at?: string | null
          name?: string
          next_run_at?: string | null
          product_filter?: string[] | null
          recipients?: string[]
          schedule_day?: number | null
          schedule_time?: string
          sections?: string[]
          timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "report_schedules_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      sales: {
        Row: {
          actual_received: number | null
          actual_sales: number | null
          closed_leads_amount: number
          closed_leads_count: number
          created_at: string | null
          id: number
          lead_source: string
          period_end: string
          period_start: string
          product_id: string
          sales_target_amount: number | null
          sales_target_count: number | null
          status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          actual_received?: number | null
          actual_sales?: number | null
          closed_leads_amount?: number
          closed_leads_count?: number
          created_at?: string | null
          id?: number
          lead_source?: string
          period_end: string
          period_start: string
          product_id: string
          sales_target_amount?: number | null
          sales_target_count?: number | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          actual_received?: number | null
          actual_sales?: number | null
          closed_leads_amount?: number
          closed_leads_count?: number
          created_at?: string | null
          id?: number
          lead_source?: string
          period_end?: string
          period_start?: string
          product_id?: string
          sales_target_amount?: number | null
          sales_target_count?: number | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sales_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["product_id"]
          },
        ]
      }
    }
    Views: {
      v_content_roi: {
        Row: {
          ad_cost_share: number | null
          assigned_to: string | null
          channel: string | null
          closed_leads: number | null
          content_id: number | null
          content_status: string | null
          conversion_rate: number | null
          deal_revenue: number | null
          product_id: string | null
          production_cost: number | null
          roi: number | null
          roi_pct: number | null
          seq: number | null
          title: string | null
          total_cost: number | null
          total_leads: number | null
          type: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "contents_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["product_id"]
          },
        ]
      }
    }
    Functions: {
      get_my_approval_status: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_my_role: { Args: Record<PropertyKey, never>; Returns: string }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const

