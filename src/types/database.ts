export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRole =
  | "admin"
  | "supervisor"
  | "department_manager"
  | "finance_entry"
  | "contracts"
  | "finance_letters"
  | "warehouse_entry"
  | "viewer";

export type FundingSource = "treasury" | "self_funding";
export type PaymentType = "advance" | "after_supply";
export type PdnStatus = "unpaid" | "in_payment" | "paid";
export type PaymentStatus = "draft" | "forwarded" | "letter_issued" | "cancelled";
export type TechnicalBodyLevel =
  | "sector"
  | "central_admin"
  | "general_admin"
  | "admin"
  | "room"
  | "project"
  | "directorate";

export interface Database {
  public: {
    Tables: {
      technical_bodies: {
        Row: {
          id: string;
          parent_id: string | null;
          body_level: TechnicalBodyLevel;
          code: string;
          name_ar: string;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          parent_id?: string | null;
          body_level?: TechnicalBodyLevel;
          code: string;
          name_ar: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          parent_id?: string | null;
          body_level?: TechnicalBodyLevel;
          code?: string;
          name_ar?: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      storage_locations: {
        Row: {
          id: string;
          name_ar: string;
          location_type: "main" | "branch";
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name_ar: string;
          location_type?: "main" | "branch";
          is_active?: boolean;
        };
        Update: {
          name_ar?: string;
          location_type?: "main" | "branch";
          is_active?: boolean;
        };
        Relationships: [];
      };
      companies: {
        Row: {
          id: string;
          name_ar: string;
          tax_number: string | null;
          phone: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name_ar: string;
          tax_number?: string | null;
          phone?: string | null;
          is_active?: boolean;
        };
        Update: {
          name_ar?: string;
          tax_number?: string | null;
          phone?: string | null;
          is_active?: boolean;
        };
        Relationships: [];
      };
      categories: {
        Row: {
          id: string;
          parent_id: string | null;
          code: string;
          name_ar: string;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          parent_id?: string | null;
          code: string;
          name_ar: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          parent_id?: string | null;
          code?: string;
          name_ar?: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      fiscal_years: {
        Row: {
          id: string;
          label: string;
          start_date: string;
          end_date: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          label: string;
          start_date: string;
          end_date: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          label?: string;
          start_date?: string;
          end_date?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      payment_stages: {
        Row: {
          id: string;
          fiscal_year_id: string;
          stage_number: number;
          name_ar: string;
          start_date: string | null;
          end_date: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          fiscal_year_id: string;
          stage_number: number;
          name_ar: string;
          start_date?: string | null;
          end_date?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          fiscal_year_id?: string;
          stage_number?: number;
          name_ar?: string;
          start_date?: string | null;
          end_date?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          full_name: string;
          email: string | null;
          phone: string | null;
          national_id: string | null;
          role: UserRole;
          technical_body_id: string | null;
          encrypted_password: string | null;
          custom_permissions: string[];
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          email?: string | null;
          phone?: string | null;
          national_id?: string | null;
          role?: UserRole;
          technical_body_id?: string | null;
          encrypted_password?: string | null;
          custom_permissions?: string[];
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          email?: string | null;
          phone?: string | null;
          national_id?: string | null;
          role?: UserRole;
          technical_body_id?: string | null;
          encrypted_password?: string | null;
          custom_permissions?: string[];
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      supply_order_requests: {
        Row: {
          id: string;
          sor_number: string;
          technical_body_id: string;
          category_id: string;
          total_amount: number;
          funding_source: FundingSource;
          payment_type: PaymentType;
          contract_description: string | null;
          approval_authority: string | null;
          items_count: number | null;
          request_date: string | null;
          approved_by_name: string;
          notes: string | null;
          registered_by: string;
          is_returned: boolean;
          return_reason: string | null;
          returned_by: string | null;
          returned_at: string | null;
          updated_by: string | null;
          edit_reason: string | null;
          exceeds_sor_base?: boolean;
          exceeds_sor_with_upa?: boolean;
          overage_amount?: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          sor_number: string;
          technical_body_id: string;
          category_id: string;
          total_amount: number;
          funding_source: FundingSource;
          payment_type?: PaymentType;
          contract_description?: string | null;
          approval_authority?: string | null;
          items_count?: number | null;
          request_date?: string | null;
          approved_by_name: string;
          notes?: string | null;
          registered_by: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          sor_number?: string;
          technical_body_id?: string;
          category_id?: string;
          total_amount?: number;
          funding_source?: FundingSource;
          payment_type?: PaymentType;
          contract_description?: string | null;
          approval_authority?: string | null;
          items_count?: number | null;
          request_date?: string | null;
          approved_by_name?: string;
          notes?: string | null;
          registered_by?: string;
          is_returned?: boolean;
          return_reason?: string | null;
          updated_by?: string | null;
          edit_reason?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      payments: {
        Row: {
          id: string;
          payment_number: number;
          payment_stage_id: string;
          funding_source: FundingSource;
          requested_amount: number;
          selected_amount: number;
          selection_mode: "auto" | "manual";
          selection_reason: string | null;
          status: PaymentStatus;
          created_by: string;
          forwarded_at: string | null;
          forwarded_by: string | null;
          letter_no: string | null;
          letter_issued_at: string | null;
          letter_issued_by: string | null;
          cancelled_at: string | null;
          cancelled_by: string | null;
          cancel_reason: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          payment_stage_id: string;
          funding_source: FundingSource;
          requested_amount: number;
          selected_amount?: number;
          status?: PaymentStatus;
          created_by: string;
        };
        Update: {
          payment_stage_id?: string;
          funding_source?: FundingSource;
          requested_amount?: number;
          selected_amount?: number;
          status?: PaymentStatus;
        };
        Relationships: [];
      };
      priced_delivery_notes: {
        Row: {
          id: string;
          pdn_number: string;
          pdn_date: string;
          supplier_name: string;
          company_id?: string | null;
          sor_id: string;
          category_id: string;
          amount: number;
          amount_in_words: string | null;
          supply_order_date: string | null;
          storage_location: "main" | "branch" | null;
          storage_location_id: string | null;
          storage_location_name: string | null;
          status: PdnStatus;
          payment_id: string | null;
          created_by: string;
          is_returned: boolean;
          return_reason: string | null;
          returned_by: string | null;
          returned_at: string | null;
          updated_by: string | null;
          edit_reason: string | null;
          exceeds_sor_base?: boolean;
          exceeds_sor_with_upa?: boolean;
          overage_amount?: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          pdn_number: string;
          pdn_date: string;
          supplier_name: string;
          company_id?: string | null;
          sor_id: string;
          category_id: string;
          amount: number;
          amount_in_words: string | null;
          supply_order_date: string | null;
          storage_location?: "main" | "branch" | null;
          storage_location_id?: string | null;
          storage_location_name?: string | null;
          status?: PdnStatus;
          payment_id?: string | null;
          created_by: string;
        };
        Update: {
          pdn_number?: string;
          pdn_date?: string;
          supplier_name?: string;
          company_id?: string | null;
          sor_id?: string;
          category_id?: string;
          amount?: number;
          amount_in_words?: string | null;
          supply_order_date?: string | null;
          storage_location?: "main" | "branch" | null;
          storage_location_id?: string | null;
          storage_location_name?: string | null;
          is_returned?: boolean;
          return_reason?: string | null;
          updated_by?: string | null;
          edit_reason?: string | null;
        };
        Relationships: [];
      };
      audit_log: {
        Row: {
          id: number;
          at: string;
          actor_id: string | null;
          action: string;
          table_name: string | null;
          record_id: string | null;
          old_data: Json | null;
          new_data: Json | null;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      user_technical_bodies: {
        Row: {
          user_id: string;
          technical_body_id: string;
          created_at: string;
        };
        Insert: {
          user_id: string;
          technical_body_id: string;
          created_at?: string;
        };
        Update: never;
        Relationships: [];
      };
      user_categories: {
        Row: {
          user_id: string;
          category_id: string;
          created_at: string;
        };
        Insert: {
          user_id: string;
          category_id: string;
          created_at?: string;
        };
        Update: never;
        Relationships: [];
      };
    };
    Views: {
      sor_summary: {
        Row: {
          id: string;
          sor_number: string;
          technical_body_id: string;
          category_id: string;
          total_amount: number;
          funding_source: FundingSource;
          payment_type: PaymentType;
          contract_description: string | null;
          approval_authority: string | null;
          items_count: number | null;
          request_date: string | null;
          registered_by: string;
          notes: string | null;
          approved_by_name: string;
          is_returned: boolean;
          return_reason: string | null;
          returned_by: string | null;
          returned_at: string | null;
          updated_by: string | null;
          edit_reason: string | null;
          exceeds_sor_base?: boolean;
          exceeds_sor_with_upa?: boolean;
          overage_amount?: number;
          created_at: string;
          updated_at: string;
          covered_amount: number;
          remaining_amount: number;
          coverage_pct: number;
          upa_fee_amount?: number;
          total_with_upa?: number;
          remaining_with_upa?: number;
          is_over_base?: boolean;
          is_over_upa?: boolean;
        };
        Relationships: [];
      };
    };
    Functions: {
      app_role: {
        Args: Record<PropertyKey, never>;
        Returns: UserRole;
      };
      create_payment: {
        Args: {
          p_stage_id: string;
          p_requested: number;
          p_source: FundingSource;
        };
        Returns: string;
      };
      create_manual_payment: {
        Args: {
          p_stage_id: string;
          p_source: FundingSource;
          p_pdn_ids: string[];
          p_reason: string;
        };
        Returns: string;
      };
      forward_payment: {
        Args: { p_payment_id: string };
        Returns: undefined;
      };
      issue_payment_letter: {
        Args: { p_payment_id: string };
        Returns: string;
      };
      cancel_payment: {
        Args: { p_payment_id: string; p_reason: string };
        Returns: undefined;
      };
      log_event: {
        Args: {
          p_action: string;
          p_record?: string | null;
          p_details?: Json | null;
        };
        Returns: undefined;
      };
      return_sor_for_correction: {
        Args: { p_sor_id: string; p_reason: string };
        Returns: undefined;
      };
      return_pdn_for_correction: {
        Args: { p_pdn_id: string; p_reason: string };
        Returns: undefined;
      };
    };
    Enums: {
      user_role: UserRole;
      funding_source: FundingSource;
      pdn_status: PdnStatus;
      payment_status: PaymentStatus;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}
