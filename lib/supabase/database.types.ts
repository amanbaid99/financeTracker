export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18";
  };
  public: {
    Tables: {
      ai_requests: {
        Row: {
          created_at: string;
          feature: string;
          id: string;
          model: string;
          ok: boolean;
          tier: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          feature: string;
          id?: string;
          model: string;
          ok: boolean;
          tier: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          feature?: string;
          id?: string;
          model?: string;
          ok?: boolean;
          tier?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      allocation_plans: {
        Row: {
          created_at: string;
          engine_version: string;
          id: string;
          input_revision: string;
          inputs: Json;
          result: Json;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          engine_version: string;
          id?: string;
          input_revision: string;
          inputs: Json;
          result: Json;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          engine_version?: string;
          id?: string;
          input_revision?: string;
          inputs?: Json;
          result?: Json;
          user_id?: string;
        };
        Relationships: [];
      };
      allowed_emails: {
        Row: {
          added_at: string;
          email: string;
          note: string | null;
        };
        Insert: {
          added_at?: string;
          email: string;
          note?: string | null;
        };
        Update: {
          added_at?: string;
          email?: string;
          note?: string | null;
        };
        Relationships: [];
      };
      app_admins: {
        Row: {
          added_at: string;
          email: string;
        };
        Insert: {
          added_at?: string;
          email: string;
        };
        Update: {
          added_at?: string;
          email?: string;
        };
        Relationships: [];
      };
      bank_transactions: {
        Row: {
          account_last4: string | null;
          amount: number;
          category: string | null;
          created_at: string;
          happened_at: string;
          id: string;
          kind: string;
          notified_at: string | null;
          party: string | null;
          source_id: string;
          user_id: string;
        };
        Insert: {
          account_last4?: string | null;
          amount: number;
          category?: string | null;
          created_at?: string;
          happened_at: string;
          id?: string;
          kind: string;
          notified_at?: string | null;
          party?: string | null;
          source_id: string;
          user_id: string;
        };
        Update: {
          account_last4?: string | null;
          amount?: number;
          category?: string | null;
          created_at?: string;
          happened_at?: string;
          id?: string;
          kind?: string;
          notified_at?: string | null;
          party?: string | null;
          source_id?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      bill_status: {
        Row: {
          bill_key: string;
          id: string;
          month: string;
          paid: boolean;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          bill_key: string;
          id?: string;
          month: string;
          paid?: boolean;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          bill_key?: string;
          id?: string;
          month?: string;
          paid?: boolean;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      budget_ideas: {
        Row: {
          budget: Json;
          created_at: string;
          id: string;
          name: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          budget: Json;
          created_at?: string;
          id?: string;
          name: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          budget?: Json;
          created_at?: string;
          id?: string;
          name?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      budget_ratio_plans: {
        Row: {
          plan: Json;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          plan: Json;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          plan?: Json;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      card_transactions: {
        Row: {
          id: string;
          user_id: string;
          card_id: string;
          category: string | null;
          amount: number;
          kind: string;
          merchant: string | null;
          happened_at: string;
          notified_at: string | null;
          source_id: string;
          created_at: string;
          via_upi: boolean;
          bucket: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          card_id: string;
          category?: string | null;
          amount: number;
          kind?: string;
          merchant?: string | null;
          happened_at: string;
          notified_at?: string | null;
          source_id: string;
          created_at?: string;
          via_upi?: boolean;
          bucket?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          card_id?: string;
          category?: string | null;
          amount?: number;
          kind?: string;
          merchant?: string | null;
          happened_at?: string;
          notified_at?: string | null;
          source_id?: string;
          created_at?: string;
          via_upi?: boolean;
          bucket?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "card_transactions_card_id_fkey";
            columns: ["card_id"];
            isOneToOne: false;
            referencedRelation: "credit_cards";
            referencedColumns: ["id"];
          },
        ];
      };
      card_alert_keys: {
        Row: {
          user_id: string;
          key_hash: string;
          created_at: string;
          last_used_at: string | null;
          last_added: number;
          last_unmatched: string[];
          script_url: string | null;
          sync_tried_at: string | null;
        };
        Insert: {
          user_id?: string;
          key_hash: string;
          created_at?: string;
          last_used_at?: string | null;
          last_added?: number;
          last_unmatched?: string[];
          script_url?: string | null;
          sync_tried_at?: string | null;
        };
        Update: {
          user_id?: string;
          key_hash?: string;
          created_at?: string;
          last_used_at?: string | null;
          last_added?: number;
          last_unmatched?: string[];
          script_url?: string | null;
          sync_tried_at?: string | null;
        };
        Relationships: [];
      };
      card_bills: {
        Row: {
          amount: number;
          card_id: string;
          created_at: string;
          due_date: string | null;
          id: string;
          month: string;
          note: string | null;
          paid: boolean;
          user_id: string;
        };
        Insert: {
          amount: number;
          card_id: string;
          created_at?: string;
          due_date?: string | null;
          id?: string;
          month: string;
          note?: string | null;
          paid?: boolean;
          user_id?: string;
        };
        Update: {
          amount?: number;
          card_id?: string;
          created_at?: string;
          due_date?: string | null;
          id?: string;
          month?: string;
          note?: string | null;
          paid?: boolean;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "card_bills_card_id_fkey";
            columns: ["card_id"];
            isOneToOne: false;
            referencedRelation: "credit_cards";
            referencedColumns: ["id"];
          },
        ];
      };
      card_milestones: {
        Row: {
          card_id: string;
          created_at: string;
          deadline: string | null;
          id: string;
          name: string;
          period: string;
          reward: string | null;
          target: number;
          user_id: string;
        };
        Insert: {
          card_id: string;
          created_at?: string;
          deadline?: string | null;
          id?: string;
          name: string;
          period: string;
          reward?: string | null;
          target: number;
          user_id?: string;
        };
        Update: {
          card_id?: string;
          created_at?: string;
          deadline?: string | null;
          id?: string;
          name?: string;
          period?: string;
          reward?: string | null;
          target?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "card_milestones_card_id_fkey";
            columns: ["card_id"];
            isOneToOne: false;
            referencedRelation: "credit_cards";
            referencedColumns: ["id"];
          },
        ];
      };
      consents: {
        Row: {
          created_at: string;
          granted: boolean;
          id: string;
          kind: Database["public"]["Enums"]["consent_kind"];
          user_id: string;
          version: string;
        };
        Insert: {
          created_at?: string;
          granted?: boolean;
          id?: string;
          kind: Database["public"]["Enums"]["consent_kind"];
          user_id?: string;
          version: string;
        };
        Update: {
          created_at?: string;
          granted?: boolean;
          id?: string;
          kind?: Database["public"]["Enums"]["consent_kind"];
          user_id?: string;
          version?: string;
        };
        Relationships: [];
      };
      credit_cards: {
        Row: {
          addon_last4: string | null;
          cashback: Json | null;
          annual_fee: number | null;
          feature_details: Json | null;
          bank_spent: number | null;
          bank_spent_on: string | null;
          benefits: string[];
          best_for: string[];
          color: string | null;
          created_at: string;
          due_day: number | null;
          id: string;
          label: string;
          outstanding: number;
          outstanding_on: string | null;
          outstanding_at: string | null;
          last4: string | null;
          last6: string | null;
          rewards: string | null;
          sort_order: number | null;
          statement_day: number | null;
          unbilled: number;
          unbilled_as_of: string | null;
          user_id: string;
          year_start: string | null;
        };
        Insert: {
          addon_last4?: string | null;
          cashback?: Json | null;
          annual_fee?: number | null;
          feature_details?: Json | null;
          bank_spent?: number | null;
          bank_spent_on?: string | null;
          benefits?: string[];
          best_for?: string[];
          color?: string | null;
          created_at?: string;
          due_day?: number | null;
          id?: string;
          label: string;
          outstanding?: number;
          outstanding_on?: string | null;
          outstanding_at?: string | null;
          last4?: string | null;
          last6?: string | null;
          rewards?: string | null;
          sort_order?: number | null;
          statement_day?: number | null;
          unbilled?: number;
          unbilled_as_of?: string | null;
          user_id?: string;
          year_start?: string | null;
        };
        Update: {
          addon_last4?: string | null;
          cashback?: Json | null;
          annual_fee?: number | null;
          feature_details?: Json | null;
          bank_spent?: number | null;
          bank_spent_on?: string | null;
          benefits?: string[];
          best_for?: string[];
          color?: string | null;
          created_at?: string;
          due_day?: number | null;
          id?: string;
          label?: string;
          outstanding?: number;
          outstanding_on?: string | null;
          outstanding_at?: string | null;
          last4?: string | null;
          last6?: string | null;
          rewards?: string | null;
          sort_order?: number | null;
          statement_day?: number | null;
          unbilled?: number;
          unbilled_as_of?: string | null;
          user_id?: string;
          year_start?: string | null;
        };
        Relationships: [];
      };
      expenses: {
        Row: {
          amount_monthly: number;
          category: string;
          id: string;
          is_essential: boolean;
          user_id: string;
        };
        Insert: {
          amount_monthly: number;
          category: string;
          id?: string;
          is_essential?: boolean;
          user_id?: string;
        };
        Update: {
          amount_monthly?: number;
          category?: string;
          id?: string;
          is_essential?: boolean;
          user_id?: string;
        };
        Relationships: [];
      };
      goal_allocations: {
        Row: {
          goal_id: string;
          holding_id: string;
          id: string;
          percent: number;
          user_id: string;
        };
        Insert: {
          goal_id: string;
          holding_id: string;
          id?: string;
          percent: number;
          user_id?: string;
        };
        Update: {
          goal_id?: string;
          holding_id?: string;
          id?: string;
          percent?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "goal_allocations_goal_id_fkey";
            columns: ["goal_id"];
            isOneToOne: false;
            referencedRelation: "goals";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "goal_allocations_holding_id_fkey";
            columns: ["holding_id"];
            isOneToOne: false;
            referencedRelation: "holdings";
            referencedColumns: ["id"];
          },
        ];
      };
      goal_bills: {
        Row: {
          amount: number;
          created_at: string;
          every_months: number;
          goal_id: string;
          id: string;
          name: string;
          next_due: string;
          user_id: string;
        };
        Insert: {
          amount: number;
          created_at?: string;
          every_months: number;
          goal_id: string;
          id?: string;
          name: string;
          next_due: string;
          user_id?: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          every_months?: number;
          goal_id?: string;
          id?: string;
          name?: string;
          next_due?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "goal_bills_goal_id_fkey";
            columns: ["goal_id"];
            isOneToOne: false;
            referencedRelation: "goals";
            referencedColumns: ["id"];
          },
        ];
      };
      goals: {
        Row: {
          created_at: string;
          id: string;
          inflation_rate: number | null;
          loan_as_of: string | null;
          loan_emi: number | null;
          loan_emi_day: number | null;
          loan_first_emi: string | null;
          loan_foreclosure_gst: boolean;
          loan_foreclosure_pct: number | null;
          loan_id: string | null;
          loan_months_left: number | null;
          loan_outstanding: number | null;
          loan_rate: number | null;
          name: string;
          plan_rank: number | null;
          planning_settings: Json;
          priority: number;
          saved_amount: number;
          self_loan: boolean;
          status: string | null;
          target_date: string | null;
          target_today: number;
          type: Database["public"]["Enums"]["goal_type"];
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          inflation_rate?: number | null;
          loan_as_of?: string | null;
          loan_emi?: number | null;
          loan_emi_day?: number | null;
          loan_first_emi?: string | null;
          loan_foreclosure_gst?: boolean;
          loan_foreclosure_pct?: number | null;
          loan_id?: string | null;
          loan_months_left?: number | null;
          loan_outstanding?: number | null;
          loan_rate?: number | null;
          name: string;
          plan_rank?: number | null;
          planning_settings?: Json;
          priority?: number;
          saved_amount?: number;
          self_loan?: boolean;
          status?: string | null;
          target_date?: string | null;
          target_today: number;
          type: Database["public"]["Enums"]["goal_type"];
          user_id?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          inflation_rate?: number | null;
          loan_as_of?: string | null;
          loan_emi?: number | null;
          loan_emi_day?: number | null;
          loan_first_emi?: string | null;
          loan_foreclosure_gst?: boolean;
          loan_foreclosure_pct?: number | null;
          loan_id?: string | null;
          loan_months_left?: number | null;
          loan_outstanding?: number | null;
          loan_rate?: number | null;
          name?: string;
          plan_rank?: number | null;
          planning_settings?: Json;
          priority?: number;
          saved_amount?: number;
          self_loan?: boolean;
          status?: string | null;
          target_date?: string | null;
          target_today?: number;
          type?: Database["public"]["Enums"]["goal_type"];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "goals_loan_id_fkey";
            columns: ["loan_id"];
            isOneToOne: false;
            referencedRelation: "loans";
            referencedColumns: ["id"];
          },
        ];
      };
      holdings: {
        Row: {
          category: string | null;
          current_value: number;
          expected_return_pct: number | null;
          id: string;
          invested: number | null;
          isin: string | null;
          kind: Database["public"]["Enums"]["holding_kind"];
          monthly_sip: number | null;
          name: string | null;
          planning_details: Json;
          purpose: string | null;
          sip_step_up_pct: number | null;
          source: Database["public"]["Enums"]["holding_source"];
          transition_fund: boolean;
          units: number | null;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          category?: string | null;
          current_value?: number;
          expected_return_pct?: number | null;
          id?: string;
          invested?: number | null;
          isin?: string | null;
          kind: Database["public"]["Enums"]["holding_kind"];
          monthly_sip?: number | null;
          name?: string | null;
          planning_details?: Json;
          purpose?: string | null;
          sip_step_up_pct?: number | null;
          source?: Database["public"]["Enums"]["holding_source"];
          transition_fund?: boolean;
          units?: number | null;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          category?: string | null;
          current_value?: number;
          expected_return_pct?: number | null;
          id?: string;
          invested?: number | null;
          isin?: string | null;
          kind?: Database["public"]["Enums"]["holding_kind"];
          monthly_sip?: number | null;
          name?: string | null;
          planning_details?: Json;
          purpose?: string | null;
          sip_step_up_pct?: number | null;
          source?: Database["public"]["Enums"]["holding_source"];
          transition_fund?: boolean;
          units?: number | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      income_entries: {
        Row: {
          amount: number;
          id: string;
          month: string;
          stream_id: string;
          user_id: string;
        };
        Insert: {
          amount: number;
          id?: string;
          month: string;
          stream_id: string;
          user_id?: string;
        };
        Update: {
          amount?: number;
          id?: string;
          month?: string;
          stream_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "income_entries_stream_id_fkey";
            columns: ["stream_id"];
            isOneToOne: false;
            referencedRelation: "income_streams";
            referencedColumns: ["id"];
          },
        ];
      };
      income_streams: {
        Row: {
          active: boolean;
          amount_monthly: number;
          created_at: string;
          fixed_monthly: number | null;
          id: string;
          is_gross: boolean;
          is_primary: boolean;
          label: string;
          type: Database["public"]["Enums"]["income_type"];
          user_id: string;
        };
        Insert: {
          active?: boolean;
          amount_monthly?: number;
          created_at?: string;
          fixed_monthly?: number | null;
          id?: string;
          is_gross?: boolean;
          is_primary?: boolean;
          label: string;
          type: Database["public"]["Enums"]["income_type"];
          user_id?: string;
        };
        Update: {
          active?: boolean;
          amount_monthly?: number;
          created_at?: string;
          fixed_monthly?: number | null;
          id?: string;
          is_gross?: boolean;
          is_primary?: boolean;
          label?: string;
          type?: Database["public"]["Enums"]["income_type"];
          user_id?: string;
        };
        Relationships: [];
      };
      insurance_policies: {
        Row: {
          cover_amount: number;
          covers: string;
          debit_day: number | null;
          id: string;
          in_budget: boolean;
          kind: Database["public"]["Enums"]["insurance_kind"];
          premium: number | null;
          premium_frequency: string;
          renewal_date: string | null;
          renewal_month: number | null;
          source: Database["public"]["Enums"]["insurance_source"];
          user_id: string;
        };
        Insert: {
          cover_amount?: number;
          covers?: string;
          debit_day?: number | null;
          id?: string;
          in_budget?: boolean;
          kind: Database["public"]["Enums"]["insurance_kind"];
          premium?: number | null;
          premium_frequency?: string;
          renewal_date?: string | null;
          renewal_month?: number | null;
          source: Database["public"]["Enums"]["insurance_source"];
          user_id?: string;
        };
        Update: {
          cover_amount?: number;
          covers?: string;
          debit_day?: number | null;
          id?: string;
          in_budget?: boolean;
          kind?: Database["public"]["Enums"]["insurance_kind"];
          premium?: number | null;
          premium_frequency?: string;
          renewal_date?: string | null;
          renewal_month?: number | null;
          source?: Database["public"]["Enums"]["insurance_source"];
          user_id?: string;
        };
        Relationships: [];
      };
      liabilities: {
        Row: {
          emi: number | null;
          id: string;
          interest_rate: number | null;
          kind: Database["public"]["Enums"]["liability_kind"];
          label: string | null;
          outstanding: number;
          user_id: string;
        };
        Insert: {
          emi?: number | null;
          id?: string;
          interest_rate?: number | null;
          kind: Database["public"]["Enums"]["liability_kind"];
          label?: string | null;
          outstanding?: number;
          user_id?: string;
        };
        Update: {
          emi?: number | null;
          id?: string;
          interest_rate?: number | null;
          kind?: Database["public"]["Enums"]["liability_kind"];
          label?: string | null;
          outstanding?: number;
          user_id?: string;
        };
        Relationships: [];
      };
      loan_payments: {
        Row: {
          amount: number;
          created_at: string;
          due_date: string;
          id: string;
          kind: string;
          loan_id: string;
          note: string | null;
          paid_on: string;
          prev_as_of: string;
          prev_outstanding: number;
          user_id: string;
        };
        Insert: {
          amount: number;
          created_at?: string;
          due_date: string;
          id?: string;
          kind?: string;
          loan_id: string;
          note?: string | null;
          paid_on?: string;
          prev_as_of: string;
          prev_outstanding: number;
          user_id?: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          due_date?: string;
          id?: string;
          kind?: string;
          loan_id?: string;
          note?: string | null;
          paid_on?: string;
          prev_as_of?: string;
          prev_outstanding?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "loan_payments_loan_id_fkey";
            columns: ["loan_id"];
            isOneToOne: false;
            referencedRelation: "loans";
            referencedColumns: ["id"];
          },
        ];
      };
      loans: {
        Row: {
          balance_confirmed_on: string | null;
          bill_day: number | null;
          card_id: string | null;
          close_by: string | null;
          created_at: string;
          emi: number | null;
          emi_day: number | null;
          first_emi: string | null;
          foreclosure_gst: boolean;
          foreclosure_pct: number | null;
          id: string;
          in_overall: boolean;
          months_left: number | null;
          name: string;
          on_status: boolean;
          outstanding: number;
          outstanding_as_of: string;
          principal: number | null;
          receivable_item_id: string | null;
          receivable_extra: number;
          rate: number;
          taken_on: string | null;
          total_emis: number | null;
          type: string;
          user_id: string;
        };
        Insert: {
          balance_confirmed_on?: string | null;
          bill_day?: number | null;
          card_id?: string | null;
          close_by?: string | null;
          created_at?: string;
          emi?: number | null;
          emi_day?: number | null;
          first_emi?: string | null;
          foreclosure_gst?: boolean;
          foreclosure_pct?: number | null;
          id?: string;
          in_overall?: boolean;
          months_left?: number | null;
          name: string;
          on_status?: boolean;
          outstanding: number;
          outstanding_as_of?: string;
          principal?: number | null;
          receivable_item_id?: string | null;
          receivable_extra?: number;
          rate?: number;
          taken_on?: string | null;
          total_emis?: number | null;
          type?: string;
          user_id?: string;
        };
        Update: {
          balance_confirmed_on?: string | null;
          bill_day?: number | null;
          card_id?: string | null;
          close_by?: string | null;
          created_at?: string;
          emi?: number | null;
          emi_day?: number | null;
          first_emi?: string | null;
          foreclosure_gst?: boolean;
          foreclosure_pct?: number | null;
          id?: string;
          in_overall?: boolean;
          months_left?: number | null;
          name?: string;
          on_status?: boolean;
          outstanding?: number;
          outstanding_as_of?: string;
          principal?: number | null;
          receivable_item_id?: string | null;
          receivable_extra?: number;
          rate?: number;
          taken_on?: string | null;
          total_emis?: number | null;
          type?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "loans_card_id_fkey";
            columns: ["card_id"];
            isOneToOne: false;
            referencedRelation: "credit_cards";
            referencedColumns: ["id"];
          },
        ];
      };
      merchant_categories: {
        Row: {
          category: string;
          created_at: string;
          id: string;
          merchant: string;
          user_id: string;
        };
        Insert: {
          category: string;
          created_at?: string;
          id?: string;
          merchant: string;
          user_id?: string;
        };
        Update: {
          category?: string;
          created_at?: string;
          id?: string;
          merchant?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      mind_items: {
        Row: {
          category: string;
          created_at: string;
          done_at: string | null;
          fix: string | null;
          id: string;
          kind: string;
          paid_from: string | null;
          price: number | null;
          really: boolean;
          status: string;
          text: string;
          times_added: number;
          updated_at: string;
          user_id: string;
          worth: boolean | null;
        };
        ComputedFields: never;
        Insert: {
          category?: string;
          created_at?: string;
          done_at?: string | null;
          fix?: string | null;
          id?: string;
          kind?: string;
          paid_from?: string | null;
          price?: number | null;
          really?: boolean;
          status?: string;
          text: string;
          times_added?: number;
          updated_at?: string;
          user_id?: string;
          worth?: boolean | null;
        };
        Update: {
          category?: string;
          created_at?: string;
          done_at?: string | null;
          fix?: string | null;
          id?: string;
          kind?: string;
          paid_from?: string | null;
          price?: number | null;
          really?: boolean;
          status?: string;
          text?: string;
          times_added?: number;
          updated_at?: string;
          user_id?: string;
          worth?: boolean | null;
        };
        Relationships: [];
      };
      month_bills: {
        Row: {
          amount: number | null;
          card_id: string | null;
          created_at: string;
          due_day: number | null;
          id: string;
          label: string;
          month: string;
          recurring: boolean;
          series_id: string;
          user_id: string;
        };
        Insert: {
          amount?: number | null;
          card_id?: string | null;
          created_at?: string;
          due_day?: number | null;
          id?: string;
          label: string;
          month: string;
          recurring?: boolean;
          series_id?: string;
          user_id?: string;
        };
        Update: {
          amount?: number | null;
          card_id?: string | null;
          created_at?: string;
          due_day?: number | null;
          id?: string;
          label?: string;
          month?: string;
          recurring?: boolean;
          series_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "month_bills_card_id_fkey";
            columns: ["card_id"];
            isOneToOne: false;
            referencedRelation: "credit_cards";
            referencedColumns: ["id"];
          },
        ];
      };
      net_worth_history: {
        Row: {
          assets: number;
          card_bills: number;
          day: string;
          liabilities: number;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          assets: number;
          card_bills?: number;
          day: string;
          liabilities: number;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          assets?: number;
          card_bills?: number;
          day?: string;
          liabilities?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      pending_statements: {
        Row: {
          created_at: string;
          email_id: string;
          id: string;
          received_at: string;
          source: string;
          statement: Json;
          statement_date: string | null;
          status: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          email_id: string;
          id?: string;
          received_at: string;
          source: string;
          statement: Json;
          statement_date?: string | null;
          status?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          email_id?: string;
          id?: string;
          received_at?: string;
          source?: string;
          statement?: Json;
          statement_date?: string | null;
          status?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      planned_expenses: {
        Row: {
          amount: number;
          created_at: string;
          every_months: number;
          id: string;
          in_budget: boolean;
          name: string;
          next_due: string | null;
          user_id: string;
        };
        Insert: {
          amount: number;
          created_at?: string;
          every_months?: number;
          id?: string;
          in_budget?: boolean;
          name: string;
          next_due?: string | null;
          user_id?: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          every_months?: number;
          id?: string;
          in_budget?: boolean;
          name?: string;
          next_due?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      portfolio_reviews: {
        Row: {
          baseline: Json | null;
          checked_at: string | null;
          enabled: boolean;
          result: Json | null;
          reviewed_at: string | null;
          revision: string;
          source: string;
          state: string;
          user_id: string;
        };
        Insert: {
          baseline?: Json | null;
          checked_at?: string | null;
          enabled?: boolean;
          result?: Json | null;
          reviewed_at?: string | null;
          revision?: string;
          source?: string;
          state?: string;
          user_id?: string;
        };
        Update: {
          baseline?: Json | null;
          checked_at?: string | null;
          enabled?: boolean;
          result?: Json | null;
          reviewed_at?: string | null;
          revision?: string;
          source?: string;
          state?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      push_subscriptions: {
        Row: {
          auth: string;
          created_at: string;
          endpoint: string;
          id: string;
          p256dh: string;
          user_id: string;
        };
        Insert: {
          auth: string;
          created_at?: string;
          endpoint: string;
          id?: string;
          p256dh: string;
          user_id?: string;
        };
        Update: {
          auth?: string;
          created_at?: string;
          endpoint?: string;
          id?: string;
          p256dh?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      household_entries: {
        Row: {
          card_txn_id: string | null;
          ignored: boolean;
          amount: number;
          category: string | null;
          counts: boolean;
          created_at: string;
          id: string;
          kind: string;
          note: string | null;
          on_date: string;
          user_id: string;
        };
        Insert: {
          card_txn_id?: string | null;
          ignored?: boolean;
          amount: number;
          category?: string | null;
          counts?: boolean;
          created_at?: string;
          id?: string;
          kind: string;
          note?: string | null;
          on_date: string;
          user_id?: string;
        };
        Update: {
          card_txn_id?: string | null;
          ignored?: boolean;
          amount?: number;
          category?: string | null;
          counts?: boolean;
          created_at?: string;
          id?: string;
          kind?: string;
          note?: string | null;
          on_date?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          accent: string;
          age: number | null;
          ai_enabled: boolean;
          answered_sections: string[];
          city_tier: Database["public"]["Enums"]["city_tier"] | null;
          created_at: string;
          dependents: number | null;
          disclaimer_accepted_at: string | null;
          dob: string | null;
          hidden_tabs: string[];
          marital_status: Database["public"]["Enums"]["marital_status"] | null;
          name: string;
          onboarding_completed_at: string | null;
          plan_lump_sum: number | null;
          plan_monthly: number | null;
          plan_sip_minimums: Json;
          risk_profile: Database["public"]["Enums"]["risk_profile"] | null;
          runway_choices: Json;
          salary_best: string | null;
          salary_worst: string | null;
          sole_earner: boolean | null;
          theme: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          accent?: string;
          age?: number | null;
          ai_enabled?: boolean;
          answered_sections?: string[];
          city_tier?: Database["public"]["Enums"]["city_tier"] | null;
          created_at?: string;
          dependents?: number | null;
          disclaimer_accepted_at?: string | null;
          dob?: string | null;
          hidden_tabs?: string[];
          marital_status?: Database["public"]["Enums"]["marital_status"] | null;
          name?: string;
          onboarding_completed_at?: string | null;
          plan_lump_sum?: number | null;
          plan_monthly?: number | null;
          plan_sip_minimums?: Json;
          risk_profile?: Database["public"]["Enums"]["risk_profile"] | null;
          runway_choices?: Json;
          salary_best?: string | null;
          salary_worst?: string | null;
          sole_earner?: boolean | null;
          theme?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          accent?: string;
          age?: number | null;
          ai_enabled?: boolean;
          answered_sections?: string[];
          city_tier?: Database["public"]["Enums"]["city_tier"] | null;
          created_at?: string;
          dependents?: number | null;
          disclaimer_accepted_at?: string | null;
          dob?: string | null;
          hidden_tabs?: string[];
          marital_status?: Database["public"]["Enums"]["marital_status"] | null;
          name?: string;
          onboarding_completed_at?: string | null;
          plan_lump_sum?: number | null;
          plan_monthly?: number | null;
          plan_sip_minimums?: Json;
          risk_profile?: Database["public"]["Enums"]["risk_profile"] | null;
          runway_choices?: Json;
          salary_best?: string | null;
          salary_worst?: string | null;
          sole_earner?: boolean | null;
          theme?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      radar_access: {
        Row: {
          user_id: string;
        };
        Insert: {
          user_id: string;
        };
        Update: {
          user_id?: string;
        };
        Relationships: [];
      };
      radar_snapshots: {
        Row: {
          analysis: Json;
          candles: Json;
          engine_version: string;
          fetched_at: string;
          id: string;
          input_hash: string;
          session_date: string | null;
          source: string;
          user_id: string;
          watch_id: string;
        };
        Insert: {
          analysis: Json;
          candles: Json;
          engine_version: string;
          fetched_at?: string;
          id?: string;
          input_hash: string;
          session_date?: string | null;
          source: string;
          user_id: string;
          watch_id: string;
        };
        Update: {
          analysis?: Json;
          candles?: Json;
          engine_version?: string;
          fetched_at?: string;
          id?: string;
          input_hash?: string;
          session_date?: string | null;
          source?: string;
          user_id?: string;
          watch_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "radar_snapshots_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "radar_access";
            referencedColumns: ["user_id"];
          },
          {
            foreignKeyName: "radar_snapshots_watch_id_user_id_fkey";
            columns: ["watch_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "radar_watchlist";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      radar_watchlist: {
        Row: {
          asset_type: string;
          created_at: string;
          drawdown_pct: number | null;
          exchange: string;
          holding_confirmed: boolean;
          holding_review: Json | null;
          id: string;
          isin: string | null;
          name: string;
          price_below: number | null;
          rules_enabled: boolean;
          rules_updated_at: string | null;
          security_id: string;
          sell_above: number | null;
          sell_below: number | null;
          symbol: string;
          user_id: string;
        };
        Insert: {
          asset_type: string;
          created_at?: string;
          drawdown_pct?: number | null;
          exchange: string;
          holding_confirmed?: boolean;
          holding_review?: Json | null;
          id?: string;
          isin?: string | null;
          name: string;
          price_below?: number | null;
          rules_enabled?: boolean;
          rules_updated_at?: string | null;
          security_id: string;
          sell_above?: number | null;
          sell_below?: number | null;
          symbol: string;
          user_id: string;
        };
        Update: {
          asset_type?: string;
          created_at?: string;
          drawdown_pct?: number | null;
          exchange?: string;
          holding_confirmed?: boolean;
          holding_review?: Json | null;
          id?: string;
          isin?: string | null;
          name?: string;
          price_below?: number | null;
          rules_enabled?: boolean;
          rules_updated_at?: string | null;
          security_id?: string;
          sell_above?: number | null;
          sell_below?: number | null;
          symbol?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "radar_watchlist_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "radar_access";
            referencedColumns: ["user_id"];
          },
        ];
      };
      runway_items: {
        Row: {
          batch: string | null;
          amount: number;
          created_at: string;
          done: boolean;
          due: string | null;
          id: string;
          kind: string;
          label: string;
          user_id: string;
        };
        Insert: {
          batch?: string | null;
          amount: number;
          created_at?: string;
          done?: boolean;
          due?: string | null;
          id?: string;
          kind: string;
          label: string;
          user_id?: string;
        };
        Update: {
          batch?: string | null;
          amount?: number;
          created_at?: string;
          done?: boolean;
          due?: string | null;
          id?: string;
          kind?: string;
          label?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      self_loan_entries: {
        Row: {
          amount: number;
          created_at: string;
          id: string;
          kind: string;
          note: string | null;
          on_date: string;
          user_id: string;
        };
        Insert: {
          amount: number;
          created_at?: string;
          id?: string;
          kind: string;
          note?: string | null;
          on_date: string;
          user_id?: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          id?: string;
          kind?: string;
          note?: string | null;
          on_date?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      settings: {
        Row: {
          household_card_id: string | null;
          household_card_since: string | null;
          salary_from: string | null;
          salary_skip: string | null;
          bank_balance: number | null;
          bank_balance_at: string | null;
          bank_balance_emailed: boolean;
          backup_on: string | null;
          bank_balance_on: string | null;
          config_overrides: Json;
          last_cas_import_at: string | null;
          plan_text: string | null;
          seen_guides: string[];
          update_snoozes: Json;
          updated_at: string;
          user_id: string;
          whats_new_seen: string | null;
          wishlist_pot_since: string | null;
        };
        Insert: {
          household_card_id?: string | null;
          household_card_since?: string | null;
          salary_from?: string | null;
          salary_skip?: string | null;
          bank_balance?: number | null;
          bank_balance_at?: string | null;
          bank_balance_emailed?: boolean;
          backup_on?: string | null;
          bank_balance_on?: string | null;
          config_overrides?: Json;
          last_cas_import_at?: string | null;
          plan_text?: string | null;
          seen_guides?: string[];
          update_snoozes?: Json;
          updated_at?: string;
          user_id: string;
          whats_new_seen?: string | null;
          wishlist_pot_since?: string | null;
        };
        Update: {
          household_card_id?: string | null;
          household_card_since?: string | null;
          salary_from?: string | null;
          salary_skip?: string | null;
          bank_balance?: number | null;
          bank_balance_at?: string | null;
          bank_balance_emailed?: boolean;
          backup_on?: string | null;
          bank_balance_on?: string | null;
          config_overrides?: Json;
          last_cas_import_at?: string | null;
          plan_text?: string | null;
          seen_guides?: string[];
          update_snoozes?: Json;
          updated_at?: string;
          user_id?: string;
          whats_new_seen?: string | null;
          wishlist_pot_since?: string | null;
        };
        Relationships: [];
      };
      spend_splits: {
        Row: {
          id: string;
          user_id: string;
          spend_source: string;
          spend_id: string;
          your_share: number;
          who: string | null;
          loan_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          spend_source: string;
          spend_id: string;
          your_share: number;
          who?: string | null;
          loan_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          spend_source?: string;
          spend_id?: string;
          your_share?: number;
          who?: string | null;
          loan_id?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      split_entries: {
        Row: {
          amount: number;
          created_at: string;
          created_by: string | null;
          id: string;
          kind: string;
          note: string;
          on_date: string;
          owner_share: number | null;
          paid_by: string;
          person_id: string;
          spend_id: string | null;
          spend_source: string | null;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          amount: number;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind: string;
          note: string;
          on_date: string;
          owner_share?: number | null;
          paid_by: string;
          person_id: string;
          spend_id?: string | null;
          spend_source?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind?: string;
          note?: string;
          on_date?: string;
          owner_share?: number | null;
          paid_by?: string;
          person_id?: string;
          spend_id?: string | null;
          spend_source?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "split_entries_person_id_fkey";
            columns: ["person_id"];
            isOneToOne: false;
            referencedRelation: "split_people";
            referencedColumns: ["id"];
          },
        ];
      };
      split_people: {
        Row: {
          created_at: string;
          id: string;
          member_email: string | null;
          name: string;
          owner_name: string;
          share_token: string | null;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          member_email?: string | null;
          name: string;
          owner_name?: string;
          share_token?: string | null;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          member_email?: string | null;
          name?: string;
          owner_name?: string;
          share_token?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      spend_paybacks: {
        Row: {
          id: string;
          user_id: string;
          credit_id: string;
          spend_source: string | null;
          spend_id: string | null;
          amount: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          credit_id: string;
          spend_source?: string | null;
          spend_id?: string | null;
          amount?: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          credit_id?: string;
          spend_source?: string | null;
          spend_id?: string | null;
          amount?: number | null;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      split_parts_are_mine: {
        Args: {
          p_source: string;
          p_spend: string;
          p_share: number;
          p_loan: string;
        };
        Returns: boolean;
      };
      payback_parts_are_mine: {
        Args: { p_credit: string; p_source: string; p_spend: string };
        Returns: boolean;
      };
      save_goal_coverage: {
        Args: { p_goal: string; p_rows: Json };
        Returns: undefined;
      };
      claim_sync: { Args: { p_force?: boolean }; Returns: boolean };
      alert_notifications: {
        Args: { p_key: string; p_source_ids: string[] };
        Returns: Json;
      };
      forget_push_endpoints: {
        Args: { p_endpoints: string[]; p_key: string };
        Returns: undefined;
      };
      ingest_bank_alerts: {
        Args: { p_alerts: Json; p_key: string };
        Returns: Json;
      };
      ingest_bank_balance: {
        Args: { p_balance: Json; p_key: string };
        Returns: Json;
      };
      card_statement_passwords: { Args: { p_key: string }; Returns: string[] };
      split_link_delete: {
        Args: { t: string; p_id: string };
        Returns: boolean;
      };
      split_link_read: { Args: { t: string }; Returns: Json };
      split_link_save: {
        Args: {
          t: string;
          p_id: string | null;
          p_kind: string;
          p_note: string;
          p_amount: number;
          p_paid_by: string;
          p_owner_share: number | null;
          p_on_date: string;
        };
        Returns: string;
      };
      split_is_member: { Args: never; Returns: boolean };
      check_alert_key: { Args: { p_key: string }; Returns: boolean };
      ingest_cas_statement: {
        Args: {
          p_email_id: string;
          p_key: string;
          p_received_at: string;
          p_statement: Json;
        };
        Returns: Json;
      };
      ingest_card_alerts: {
        Args: { p_key: string; p_alerts: Json };
        Returns: Json;
      };
      ingest_card_statements: {
        Args: { p_key: string; p_statements: Json };
        Returns: Json;
      };
      add_invite: {
        Args: { p_email: string; p_note?: string };
        Returns: undefined;
      };
      app_snapshot: { Args: { privacy_version: string }; Returns: Json };
      caller_email: { Args: never; Returns: string };
      delete_my_account: { Args: never; Returns: undefined };
      hybrid_input_revision: { Args: never; Returns: string };
      hybrid_source_revision: { Args: never; Returns: string };
      is_admin: { Args: never; Returns: boolean };
      list_invites: {
        Args: never;
        Returns: {
          added_at: string;
          email: string;
          joined: boolean;
          note: string;
        }[];
      };
      radar_latest_snapshots: {
        Args: never;
        Returns: {
          analysis: Json;
          candles: Json;
          engine_version: string;
          fetched_at: string;
          id: string;
          input_hash: string;
          session_date: string | null;
          source: string;
          user_id: string;
          watch_id: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "radar_snapshots";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      record_net_worth: { Args: { uid: string }; Returns: undefined };
      remove_invite: { Args: { p_email: string }; Returns: undefined };
      wardrobe_bootstrap: { Args: never; Returns: Json };
      wardrobe_clear_data: { Args: never; Returns: undefined };
      wardrobe_delete_item: { Args: { target_id: string }; Returns: undefined };
      wardrobe_export_data: { Args: never; Returns: Json };
      wardrobe_rate_recommendation: {
        Args: { rating_value: number; reason_text: string; target_id: string };
        Returns: undefined;
      };
      wardrobe_record_recommendation: {
        Args: {
          explanation: string;
          missing_slots: string[];
          owned_ids: string[];
          request_id: string;
          selected_occasion: string;
        };
        Returns: Json;
      };
      wardrobe_reserve_capture: { Args: never; Returns: undefined };
      wardrobe_save_item: { Args: { payload: Json }; Returns: Json };
      wardrobe_save_preferences: {
        Args: { payload: Json };
        Returns: undefined;
      };
    };
    Enums: {
      city_tier: "metro" | "tier2" | "tier3";
      consent_kind: "privacy_policy" | "disclaimer" | "ai_processing";
      goal_type:
        | "emergency_fund"
        | "insurance_premium_fund"
        | "wedding"
        | "house_down_payment"
        | "vehicle"
        | "education"
        | "travel"
        | "retirement"
        | "medical"
        | "custom"
        | "loan_payoff"
        | "bills_fund"
        | "savings_fund";
      holding_kind:
        | "savings"
        | "fd"
        | "ppf"
        | "epf"
        | "nps"
        | "mutual_fund"
        | "stock"
        | "gold"
        | "other";
      holding_source: "manual" | "cas";
      income_type:
        | "stable_salary"
        | "variable_salary"
        | "freelance"
        | "business"
        | "rental"
        | "bonus"
        | "other";
      insurance_kind: "health" | "term" | "other";
      insurance_source: "personal" | "employer" | "family";
      liability_kind:
        | "credit_card"
        | "personal_loan"
        | "car"
        | "home"
        | "education"
        | "other";
      marital_status: "single" | "married" | "other";
      risk_profile: "conservative" | "moderate" | "aggressive";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      city_tier: ["metro", "tier2", "tier3"],
      consent_kind: ["privacy_policy", "disclaimer", "ai_processing"],
      goal_type: [
        "emergency_fund",
        "insurance_premium_fund",
        "wedding",
        "house_down_payment",
        "vehicle",
        "education",
        "travel",
        "retirement",
        "medical",
        "custom",
        "loan_payoff",
        "bills_fund",
        "savings_fund",
      ],
      holding_kind: [
        "savings",
        "fd",
        "ppf",
        "epf",
        "nps",
        "mutual_fund",
        "stock",
        "gold",
        "other",
      ],
      holding_source: ["manual", "cas"],
      income_type: [
        "stable_salary",
        "variable_salary",
        "freelance",
        "business",
        "rental",
        "bonus",
        "other",
      ],
      insurance_kind: ["health", "term", "other"],
      insurance_source: ["personal", "employer", "family"],
      liability_kind: [
        "credit_card",
        "personal_loan",
        "car",
        "home",
        "education",
        "other",
      ],
      marital_status: ["single", "married", "other"],
      risk_profile: ["conservative", "moderate", "aggressive"],
    },
  },
} as const;
