import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';

import { environment } from '../../../environments/environment';
import { ApiEnvelope } from '../../shared/models/common.model';
import {
  InventoryItem,
  InventoryDetailRow,
  PublisherOption,
  ClosingStockRow,
  ClosingStockReadRow,
} from '../../shared/models/inventory.model';

/**
 * Inventory + masters data access (SALES-PURCHASE-RULES.md §5.3, §5.4, §5.6).
 * Save wrappers use the EXACT backend keys. GET responses wrap their list in a
 * property whose name we can't fully confirm without the server, so `pickArray`
 * checks the documented candidate keys and falls back to the first array found.
 */
@Injectable({ providedIn: 'root' })
export class InventoryApi {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBase;

  /** GET /app/inventory/getInventoryDetails */
  getInventoryDetails(): Observable<InventoryDetailRow[]> {
    return this.http
      .get<ApiEnvelope>(`${this.base}/inventory/getInventoryDetails`)
      .pipe(map((res) => pickArray<InventoryDetailRow>(res, ['inventoryDetails', 'inventoryList'])));
  }

  /** GET /app/inventory/getPublisherDetails (loads publishers/vendors). */
  getPublisherDetails(): Observable<PublisherOption[]> {
    return this.http
      .get<ApiEnvelope>(`${this.base}/inventory/getPublisherDetails`)
      .pipe(map((res) => pickArray<PublisherOption>(res, ['publisherDetails', 'vendorDetails'])));
  }

  /** POST /app/inventory/saveInventoryDetails -> { saveInventoryDetails: [item] }. */
  saveInventoryDetails(item: InventoryItem): Observable<ApiEnvelope> {
    return this.http.post<ApiEnvelope>(`${this.base}/inventory/saveInventoryDetails`, {
      saveInventoryDetails: [item],
    });
  }

  /** GET /app/inventory/getInventoryclosingStockData */
  getClosingStock(): Observable<ClosingStockReadRow[]> {
    return this.http
      .get<ApiEnvelope>(`${this.base}/inventory/getInventoryclosingStockData`)
      .pipe(
        map((res) =>
          pickArray<ClosingStockReadRow>(res, [
            'inventoryClosingStockData',
            'closingStockDetails',
            'inventoryDetails',
          ]),
        ),
      );
  }

  /**
   * POST /app/inventory/saveInventoryClosingStockDetails
   * -> { inventoryClosingStockSaveData: [rows] } (inventoryclosingstock.js line 29).
   */
  saveClosingStock(rows: ClosingStockRow[]): Observable<ApiEnvelope> {
    return this.http.post<ApiEnvelope>(`${this.base}/inventory/saveInventoryClosingStockDetails`, {
      inventoryClosingStockSaveData: rows,
    });
  }
}

/**
 * Extract the list from a VO envelope. Tries the documented candidate keys first,
 * then falls back to the first array-valued property. Returns [] if none found.
 */
function pickArray<T>(res: ApiEnvelope | null, candidates: string[]): T[] {
  if (!res) {
    return [];
  }
  for (const key of candidates) {
    const value = res[key];
    if (Array.isArray(value)) {
      return value as T[];
    }
  }
  for (const value of Object.values(res)) {
    if (Array.isArray(value)) {
      return value as T[];
    }
  }
  return [];
}
