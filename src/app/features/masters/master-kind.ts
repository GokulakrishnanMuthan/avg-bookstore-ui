/**
 * Publishers and vendors are the same backend entity (PublisherVendor); only the
 * labels and route base differ. Route `data.kind` selects which face to show.
 */
export type MasterKind = 'publisher' | 'vendor';

export interface MasterKindConfig {
  label: string; // singular, e.g. "Publisher"
  plural: string; // e.g. "Publishers"
  basePath: string; // e.g. "/masters/publishers"
}

export const MASTER_KINDS: Record<MasterKind, MasterKindConfig> = {
  publisher: { label: 'Publisher', plural: 'Publishers', basePath: '/masters/publishers' },
  vendor: { label: 'Vendor', plural: 'Vendors', basePath: '/masters/vendors' },
};
