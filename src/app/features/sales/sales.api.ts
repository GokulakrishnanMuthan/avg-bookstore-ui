import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';

import { environment } from '../../../environments/environment';
import { ApiEnvelope } from '../../shared/models/common.model';
import {
  SalesSaveRequest,
  StoreData,
  SalesProduct,
  SalesMetaOption,
  SalesInvoiceRow,
  SalesRegisterRow,
} from '../../shared/models/sales.model';

/**
 * Sales data access (SALES-PURCHASE-RULES.md §1.5, §1.6, §5.5).
 * Save uses the EXACT documented keys (incl. the misspelled `transcationValue`
 * and the wrapper `saveCustomerDeatils`). List/metadata shapes are resolved
 * defensively since the envelope keys aren't confirmed without the server.
 */
@Injectable({ providedIn: 'root' })
export class SalesApi {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBase;

  /**
   * GET /app/salesTransaction/getStoreCompanyDetails — the POS bootstrap:
   * product catalog + payment/delivery/card-type metadata.
   */
  getStoreData(): Observable<StoreData> {
    return this.http
      .get<ApiEnvelope>(`${this.base}/salesTransaction/getStoreCompanyDetails`)
      .pipe(
        map((res) => ({
          products: pickArray<SalesProduct>(res, ['productDetails', 'catalog', 'inventoryDetails']),
          paymentModes: pickMeta(res, ['paymentModeDetails', 'paymentModes']),
          deliveryModes: pickMeta(res, ['deliveryModeDetails', 'deliveryModes']),
          cardTypes: pickMeta(res, ['cardTypeDetails', 'cardTypes']),
        })),
      );
  }

  /** GET /app/salesTransaction/getCustomerSalesDetails?phoneNo=<phone> — autofill. */
  getCustomerByPhone(phoneNo: string): Observable<ApiEnvelope> {
    const params = new HttpParams().set('phoneNo', phoneNo);
    return this.http.get<ApiEnvelope>(`${this.base}/salesTransaction/getCustomerSalesDetails`, {
      params,
    });
  }

  /** GET /app/salesTransaction/getCustomerSalesDetails?transactionId=<id> — load for edit. */
  getSaleForEdit(transactionId: string): Observable<ApiEnvelope> {
    const params = new HttpParams().set('transactionId', transactionId);
    return this.http.get<ApiEnvelope>(`${this.base}/salesTransaction/getCustomerSalesDetails`, {
      params,
    });
  }

  /** POST /app/salesTransaction/saveSalesTrasantionDetails (sic). */
  saveSale(payload: SalesSaveRequest): Observable<ApiEnvelope> {
    return this.http.post<ApiEnvelope>(
      `${this.base}/salesTransaction/saveSalesTrasantionDetails`,
      payload,
    );
  }

  /** GET /app/salesTransaction/getSalesDetails — invoice list. */
  getSalesDetails(): Observable<SalesInvoiceRow[]> {
    return this.http
      .get<ApiEnvelope>(`${this.base}/salesTransaction/getSalesDetails`)
      .pipe(map((res) => pickArray<SalesInvoiceRow>(res, ['salesDetails', 'salesList'])));
  }

  /** GET /app/salesTransaction/viewSalesReport?id=<transactionId> — print/email; returns {valid,url}. */
  viewSalesReport(transactionId: string, mode: 'print' | 'email' = 'print'): Observable<ApiEnvelope> {
    const params = new HttpParams().set('id', transactionId).set('mode', mode);
    return this.http.get<ApiEnvelope>(`${this.base}/salesTransaction/viewSalesReport`, { params });
  }

  /** GET /app/salesTransaction/getSalesregisterReportDetails?fromDate=&toDate= — register grid. */
  getRegister(fromDate: string, toDate: string): Observable<SalesRegisterRow[]> {
    const params = new HttpParams().set('fromDate', fromDate).set('toDate', toDate);
    return this.http
      .get<ApiEnvelope>(`${this.base}/salesTransaction/getSalesregisterReportDetails`, { params })
      .pipe(map((res) => pickArray<SalesRegisterRow>(res, ['salesRegisterDetails', 'reportDetails'])));
  }

  /** GET /app/jasperReports/viewDateWiseInvoiceReports — date-wise PDF; returns {valid,url}. */
  viewDateWiseReport(fromDate: string, toDate: string): Observable<ApiEnvelope> {
    const params = new HttpParams()
      .set('fromDate', fromDate)
      .set('toDate', toDate)
      .set('reportType', 'pdf');
    return this.http.get<ApiEnvelope>(`${this.base}/jasperReports/viewDateWiseInvoiceReports`, {
      params,
    });
  }

  /** GET /app/jasperReports/viewDateWiseInvoiceExcelReports — date-wise Excel; returns {valid,url}. */
  viewDateWiseExcel(fromDate: string, toDate: string): Observable<ApiEnvelope> {
    const params = new HttpParams()
      .set('fromDate', fromDate)
      .set('toDate', toDate)
      .set('reportType', 'excel');
    return this.http.get<ApiEnvelope>(`${this.base}/jasperReports/viewDateWiseInvoiceExcelReports`, {
      params,
    });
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

/** Metadata list -> {metaId,label} options, tolerating varied source key names. */
function pickMeta(res: ApiEnvelope | null, candidates: string[]): SalesMetaOption[] {
  const raw = pickArray<Record<string, unknown>>(res, candidates);
  return raw.map((o) => ({
    metaId: String(o['metaId'] ?? o['metaid'] ?? o['id'] ?? ''),
    label: String(o['metaDescription'] ?? o['label'] ?? o['description'] ?? o['name'] ?? ''),
    ...o,
  }));
}
