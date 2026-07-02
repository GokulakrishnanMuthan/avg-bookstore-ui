import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { InventoryApi } from '../inventory/inventory.api';
import { SalesApi } from '../sales/sales.api';
import { PurchaseApi } from '../purchase/purchase.api';

interface ModuleTile {
  title: string;
  icon: string;
  phase: string;
  /** Set once the feature phase lands; a tile with a route is clickable. */
  route?: string;
}

interface Kpi {
  key: string;
  label: string;
  icon: string;
  /** null while loading / unavailable. */
  value: number | null;
  route?: string;
  accent: string;
}

/**
 * Landing dashboard (replaces avg_landing.jsp). Phase F adds KPI cards computed
 * from the existing list endpoints, above the module navigation tiles.
 *
 * KPI fetches are best-effort: on error the card shows "—" (the interceptor still
 * surfaces the underlying failure), so a missing backend degrades gracefully.
 */
@Component({
  selector: 'app-dashboard',
  imports: [RouterLink],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent {
  private readonly inventoryApi = inject(InventoryApi);
  private readonly salesApi = inject(SalesApi);
  private readonly purchaseApi = inject(PurchaseApi);

  readonly loadingKpis = signal(true);

  readonly kpis = signal<Kpi[]>([
    { key: 'items', label: 'Inventory Items', icon: 'pi pi-box', value: null, route: '/inventory/items', accent: '#6366f1' },
    { key: 'lowStock', label: 'Low Stock', icon: 'pi pi-exclamation-triangle', value: null, route: '/inventory/closing-stock', accent: '#f59e0b' },
    { key: 'pending', label: 'Pending Approvals', icon: 'pi pi-check-square', value: null, route: '/purchase/approvals', accent: '#0ea5e9' },
    { key: 'invoices', label: 'Invoices', icon: 'pi pi-receipt', value: null, route: '/sales/invoices', accent: '#10b981' },
    { key: 'drafts', label: 'Draft Invoices', icon: 'pi pi-file-edit', value: null, route: '/sales/invoices', accent: '#8b5cf6' },
  ]);

  readonly modules: ModuleTile[] = [
    { title: 'Inventory', icon: 'pi pi-box', phase: 'B', route: '/inventory/items' },
    { title: 'Closing Stock', icon: 'pi pi-sliders-h', phase: 'B', route: '/inventory/closing-stock' },
    { title: 'Publishers', icon: 'pi pi-users', phase: 'C', route: '/masters/publishers' },
    { title: 'Vendors', icon: 'pi pi-truck', phase: 'C', route: '/masters/vendors' },
    { title: 'New Purchase', icon: 'pi pi-shopping-cart', phase: 'D', route: '/purchase/orders/new' },
    { title: 'Approvals', icon: 'pi pi-check-square', phase: 'D', route: '/purchase/approvals' },
    { title: 'Purchase Register', icon: 'pi pi-book', phase: 'D', route: '/purchase/register' },
    { title: 'New Sale (POS)', icon: 'pi pi-shopping-bag', phase: 'E', route: '/sales/invoices/new' },
    { title: 'Invoices', icon: 'pi pi-receipt', phase: 'E', route: '/sales/invoices' },
    { title: 'Sales Register', icon: 'pi pi-chart-line', phase: 'E', route: '/sales/register' },
  ];

  constructor() {
    this.loadKpis();
  }

  private loadKpis(): void {
    this.loadingKpis.set(true);
    let outstanding = 3;
    const done = () => {
      if (--outstanding === 0) {
        this.loadingKpis.set(false);
      }
    };

    this.inventoryApi.getInventoryDetails().subscribe({
      next: (rows) => {
        this.setKpi('items', rows.length);
        const low = rows.filter((r) => {
          const avail = Number(r['itemAvailableQuantity']);
          const reorder = Number(r['itemReorderLevel']);
          return reorder > 0 && !Number.isNaN(avail) && avail <= reorder;
        }).length;
        this.setKpi('lowStock', low);
        done();
      },
      error: done,
    });

    this.purchaseApi.getApprovalList().subscribe({
      next: (rows) => {
        this.setKpi('pending', rows.filter((r) => r.status === 'Prepared').length);
        done();
      },
      error: done,
    });

    this.salesApi.getSalesDetails().subscribe({
      next: (rows) => {
        this.setKpi('invoices', rows.length);
        this.setKpi(
          'drafts',
          rows.filter((r) => r.salesInvoiceBillingStatus === 'Draft').length,
        );
        done();
      },
      error: done,
    });
  }

  private setKpi(key: string, value: number): void {
    this.kpis.update((list) => list.map((k) => (k.key === key ? { ...k, value } : k)));
  }
}
