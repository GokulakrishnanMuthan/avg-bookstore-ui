/**
 * Common backend contracts.
 *
 * Every AVG endpoint returns the same envelope shape. The interceptor keys off
 * `valid` / `errorMsg` to decide whether the call succeeded (see api.interceptor.ts).
 * Payloads carry extra, endpoint-specific fields, so this is an open interface.
 */
export interface ApiEnvelope {
  /** true => success. false => backend swallowed an error; interceptor surfaces errorMsg. */
  valid: boolean;
  /** Machine/human message. Login treats the literal "match" as the success sentinel. */
  errorMsg?: string;
  /** Human success message shown as a toast on save flows. */
  responseMsg?: string;
  /** Report endpoints return a relative/absolute file URL here. */
  url?: string;
  [key: string]: unknown;
}

/** A `{ code, label }`-style option as returned in getStoreCompanyDetails metadata. */
export interface MetaOption {
  metaId?: string | number;
  metaCode?: string;
  metaDescription?: string;
  [key: string]: unknown;
}
