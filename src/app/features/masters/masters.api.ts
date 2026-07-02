import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';

import { environment } from '../../../environments/environment';
import { ApiEnvelope } from '../../shared/models/common.model';
import { PublisherVendor, PublisherVendorRow } from '../../shared/models/inventory.model';

/**
 * Masters (publisher/vendor) data access (SALES-PURCHASE-RULES.md §5.3, §5.6).
 * Publishers and vendors are the same backend entity: both load from
 * getPublisherDetails and save via saveVendorDetails.
 */
@Injectable({ providedIn: 'root' })
export class MastersApi {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBase;

  /** GET /app/inventory/getPublisherDetails */
  getPublishers(): Observable<PublisherVendorRow[]> {
    return this.http
      .get<ApiEnvelope>(`${this.base}/inventory/getPublisherDetails`)
      .pipe(map((res) => pickArray<PublisherVendorRow>(res, ['publisherDetails', 'vendorDetails'])));
  }

  /** POST /app/inventory/saveVendorDetails -> { saveVendorDetails: [item] } (inventory.js line 154). */
  saveVendor(item: PublisherVendor): Observable<ApiEnvelope> {
    return this.http.post<ApiEnvelope>(`${this.base}/inventory/saveVendorDetails`, {
      saveVendorDetails: [item],
    });
  }
}

/** Extract the list from a VO envelope: documented keys first, then first array. */
function pickArray<T>(res: ApiEnvelope | null, candidates: string[]): T[] {
  if (!res) {
    return [];
  }
  for (const key of candidates) {
    if (Array.isArray(res[key])) {
      return res[key] as T[];
    }
  }
  for (const value of Object.values(res)) {
    if (Array.isArray(value)) {
      return value as T[];
    }
  }
  return [];
}
