import { Component, inject, signal, viewChild } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { TableModule, Table } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';

import { MastersApi } from '../masters.api';
import { PublisherVendorRow } from '../../../shared/models/inventory.model';
import { MasterKind, MasterKindConfig, MASTER_KINDS } from '../master-kind';

/**
 * Publisher/Vendor list (replaces avgmasterspublisherpage.jsp / avgmastersvendorpage.jsp).
 * Kind (publisher|vendor) comes from route data and drives labels + edit/new routes.
 */
@Component({
  selector: 'app-masters-list',
  imports: [TableModule, ButtonModule, InputTextModule, IconFieldModule, InputIconModule],
  templateUrl: './masters-list.component.html',
  styleUrl: './masters-list.component.scss',
})
export class MastersListComponent {
  private readonly api = inject(MastersApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  private readonly table = viewChild<Table>('dt');

  readonly cfg: MasterKindConfig;
  readonly rows = signal<PublisherVendorRow[]>([]);
  readonly loading = signal(true);

  constructor() {
    const kind = (this.route.snapshot.data['kind'] as MasterKind) ?? 'publisher';
    this.cfg = MASTER_KINDS[kind];
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.getPublishers().subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  applyFilter(value: string): void {
    this.table()?.filterGlobal(value, 'contains');
  }

  newRecord(): void {
    this.router.navigate([this.cfg.basePath, 'new']);
  }

  edit(row: PublisherVendorRow): void {
    this.router.navigate([this.cfg.basePath, row.publisherID]);
  }
}
