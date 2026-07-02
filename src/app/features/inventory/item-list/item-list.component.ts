import { Component, inject, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { TableModule, Table } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';

import { InventoryApi } from '../inventory.api';
import { InventoryDetailRow } from '../../../shared/models/inventory.model';

/**
 * Inventory list (replaces avginventorytableviewpage.jsp + inventory.js list load).
 * A p-table replaces the jQuery row-string building; the global filter replaces
 * searchMultiFilterColumnValues; the footer row count replaces total_Records.
 */
@Component({
  selector: 'app-item-list',
  imports: [TableModule, ButtonModule, InputTextModule, IconFieldModule, InputIconModule],
  templateUrl: './item-list.component.html',
  styleUrl: './item-list.component.scss',
})
export class ItemListComponent {
  private readonly api = inject(InventoryApi);
  private readonly router = inject(Router);

  private readonly table = viewChild<Table>('dt');

  readonly items = signal<InventoryDetailRow[]>([]);
  readonly loading = signal(true);

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.getInventoryDetails().subscribe({
      next: (rows) => {
        this.items.set(rows);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  applyFilter(value: string): void {
    this.table()?.filterGlobal(value, 'contains');
  }

  newItem(): void {
    this.router.navigate(['/inventory/items/new']);
  }

  edit(row: InventoryDetailRow): void {
    this.router.navigate(['/inventory/items', row.itemID]);
  }
}
