import { ApiEnvelope } from './common.model';

/** POST /app/user/avgAuthentication request body (AVG-home.js line 45). */
export interface LoginRequest {
  userId: string;
  password: string;
}

/**
 * Auth response. Success requires `valid === true` AND `errorMsg === "match"`
 * (AVG-home.js lines 54-55) — preserve this exact gate.
 */
export interface LoginResponse extends ApiEnvelope {
  storeCompanyDetails?: StoreCompanyDetails;
}

/** Company header shown on invoices; stored after login for reuse. */
export interface StoreCompanyDetails {
  companyName?: string;
  companyAddress?: string;
  companyCity?: string;
  companyState?: string;
  companyZipCode?: string;
  companyPhone?: string;
  companyEmail?: string;
  [key: string]: unknown;
}
