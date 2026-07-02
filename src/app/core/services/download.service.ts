import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';

/**
 * File open/download helper. Mirrors openPrintDialog (common.js) and the Excel
 * anchor-click + delayed removeXlsxFile cleanup (salesTransaction.js §5.5).
 */
@Injectable({ providedIn: 'root' })
export class DownloadService {
  private readonly http = inject(HttpClient);

  /** Open a report PDF. The backend returns a (possibly relative) URL. */
  openPdf(url: string): void {
    if (!url) {
      return;
    }
    window.open(this.resolve(url), '_blank');
  }

  /**
   * Excel download pattern: click a hidden anchor pointing at the temp file under
   * `assetPrefix`, then after 1000ms ask the server to delete the temp file.
   * e.g. downloadExcel(res.url, '/assets/salesRegisterExcel/', 'Sales').
   */
  downloadExcel(fileName: string, assetPrefix: string, cleanupModule: string): void {
    if (!fileName) {
      return;
    }
    const href = `${assetPrefix}${fileName}`;
    const anchor = document.createElement('a');
    anchor.href = href;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);

    // Delayed cleanup — matches the old 1000ms removeXlsxFile call.
    setTimeout(() => {
      this.http
        .post(`${environment.apiBase}/jasperReports/removeXlsxFile`, {
          url: fileName,
          module: cleanupModule,
        })
        .subscribe({ error: () => void 0 }); // best-effort cleanup
    }, 1000);
  }

  /** Resolve a relative backend path against the current origin (replaceUrlWithDomain). */
  private resolve(url: string): string {
    if (/^https?:\/\//i.test(url)) {
      return url;
    }
    return `${window.location.origin}${url.startsWith('/') ? '' : '/'}${url}`;
  }
}
