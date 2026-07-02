import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';

import { environment } from '../../../environments/environment';
import { ApiEnvelope } from '../../shared/models/common.model';
import { PublisherVendorRow } from '../../shared/models/inventory.model';
import {
  PurchaseSaveRequest,
  PurchaseProduct,
  PurchaseRegisterRow,
  PurchaseApprovalRow,
  PurchaseDetail,
  PurchaseDetailLine,
} from '../../shared/models/purchase.model';

/**
 * Purchase data access (SALES-PURCHASE-RULES.md §2.5, §2.6, §5.6).
 * Save uses the EXACT documented keys (incl. misspellings). GET list shapes are
 * resolved defensively with pickArray since the envelope keys aren't confirmed.
 */
@Injectable({ providedIn: 'root' })
export class PurchaseApi {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBase;

  /** GET /app/inventory/getPublisherDetails — vendor list for the entry screen. */
  getVendors(): Observable<PublisherVendorRow[]> {
    return this.http
      .get<ApiEnvelope>(`${this.base}/inventory/getPublisherDetails`)
      .pipe(map((res) => pickArray<PublisherVendorRow>(res, ['publisherDetails', 'vendorDetails'])));
  }

  /**
   * GET /app/purchase/getPurchaseProductList?idType=publisherProductDetails&id=<publisherID>
   * — products for the selected vendor.
   */
  getPurchaseProductList(publisherID: string): Observable<PurchaseProduct[]> {
    const params = new HttpParams()
      .set('idType', 'publisherProductDetails')
      .set('id', publisherID);
    return this.http
      .get<ApiEnvelope>(`${this.base}/purchase/getPurchaseProductList`, { params })
      .pipe(map((res) => pickArray<PurchaseProduct>(res, ['productList', 'purchaseProductList'])));
  }

  /** POST /app/purchase/savePurchaseDetails — the full wrapped payload (both branches). */
  savePurchase(payload: PurchaseSaveRequest): Observable<ApiEnvelope> {
    return this.http.post<ApiEnvelope>(`${this.base}/purchase/savePurchaseDetails`, payload);
  }

  /** GET /app/purchase/getPurchaseDetails?id=<purchaseID> — reload an order (GRN/view). */
  getPurchaseDetails(purchaseID: string): Observable<PurchaseDetail> {
    const params = new HttpParams().set('id', purchaseID);
    return this.http
      .get<ApiEnvelope>(`${this.base}/purchase/getPurchaseDetails`, { params })
      .pipe(map((res) => toPurchaseDetail(res)));
  }

  /** GET /app/purchase/getPurchaseApprovedDetails — approval queue. */
  getApprovalList(): Observable<PurchaseApprovalRow[]> {
    return this.http
      .get<ApiEnvelope>(`${this.base}/purchase/getPurchaseApprovedDetails`)
      .pipe(
        map((res) =>
          pickArray<PurchaseApprovalRow>(res, ['purchaseApprovedDetails', 'approvedDetails']),
        ),
      );
  }

  /**
   * POST /app/purchase/purchaseProductAppStatus — approve/reject.
   * Reject requires a reason (§2.4 line 866).
   */
  setApprovalStatus(purchaseID: string, status: string, reason: string): Observable<ApiEnvelope> {
    return this.http.post<ApiEnvelope>(`${this.base}/purchase/purchaseProductAppStatus`, {
      purchaseID,
      status,
      reason,
    });
  }

  /** GET /app/purchase/getPurchaseReportDetails?fromDate=&toDate= — register grid. */
  getRegister(fromDate: string, toDate: string): Observable<PurchaseRegisterRow[]> {
    const params = new HttpParams().set('fromDate', fromDate).set('toDate', toDate);
    return this.http
      .get<ApiEnvelope>(`${this.base}/purchase/getPurchaseReportDetails`, { params })
      .pipe(
        map((res) => pickArray<PurchaseRegisterRow>(res, ['purchaseReportDetails', 'reportDetails'])),
      );
  }

  /** GET /app/purchase/viewDateWisePurchaseInvoiceReports — date-wise PDF; returns {valid,url}. */
  viewDateWiseReport(fromDate: string, toDate: string): Observable<ApiEnvelope> {
    const params = new HttpParams()
      .set('fromDate', fromDate)
      .set('toDate', toDate)
      .set('reportType', 'pdf');
    return this.http.get<ApiEnvelope>(
      `${this.base}/jasperReports/viewDateWisePurchaseInvoiceReports`,
      { params },
    );
  }

  /** GET — date-wise Excel; returns {valid,url} (temp file name for the anchor download). */
  viewDateWiseExcel(fromDate: string, toDate: string): Observable<ApiEnvelope> {
    const params = new HttpParams()
      .set('fromDate', fromDate)
      .set('toDate', toDate)
      .set('reportType', 'excel');
    return this.http.get<ApiEnvelope>(
      `${this.base}/jasperReports/viewDateWisePurchaseInvoiceExcelReports`,
      { params },
    );
  }

  /** GET /app/purchase/viewTransactionReport?id=<purchaseID> — single-invoice PDF. */
  viewInvoiceReport(purchaseID: string): Observable<ApiEnvelope> {
    const params = new HttpParams().set('id', purchaseID);
    return this.http.get<ApiEnvelope>(`${this.base}/purchase/viewTransactionReport`, { params });
  }
}

/** Extract a list from a VO envelope: documented keys first, then first array. */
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

/**
 * Coerce the reload envelope into a PurchaseDetail. Header fields are read from the
 * top level (or a nested header object); the line list is resolved defensively.
 */
function toPurchaseDetail(res: ApiEnvelope | null): PurchaseDetail {
  if (!res) {
    return {};
  }
  const header =
    (res['purchaseHeader'] as Record<string, unknown>) ||
    (res['header'] as Record<string, unknown>) ||
    res;
  const lines = pickArray<PurchaseDetailLine>(res, [
    'purchaseDetails',
    'purchaseLineItems',
    'lineItems',
    'productList',
  ]);
  return { ...(header as PurchaseDetail), lines };
}
