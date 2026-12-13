export interface I_Vendor {
  id: string;
  user_id: string;
  name: string;
  logo_url?: string;
  website?: string;
  // The category imports suggest first for this vendor's rows
  usual_category_id?: string | null;
  // Fill this vendor's rows with its usual category without asking
  autopilot?: boolean;
  created_at: string;
  updated_at: string;
}

export interface I_CreateVendorRequest {
  name: string;
  logo_url?: string;
  website?: string;
}

export interface I_UpdateVendorRequest {
  name?: string;
  logo_url?: string;
  website?: string;
  // null clears it, and turns autopilot off
  usual_category_id?: string | null;
  // Needs a usual category
  autopilot?: boolean;
}

// A bank text imports match to this vendor, e.g. "uber do brasi"
export interface I_VendorAliasResponse {
  id: string;
  alias: string;
}

export interface I_VendorResponse {
  data: I_Vendor;
}

export interface I_VendorsResponse {
  data: I_Vendor[];
  meta: {
    total: number;
    page: number;
    per_page: number;
    has_next: boolean;
    has_previous: boolean;
  };
}

export interface I_VendorsParams {
  [key: string]: unknown; // Added index signature
  page?: number;
  per_page?: number;
  // Case-insensitive match on the vendor name
  name_contains?: string;
  sort_by?: 'name' | 'created_at';
  sort_order?: 'asc' | 'desc';
}
