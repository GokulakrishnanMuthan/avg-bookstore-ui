import { Component, inject, signal } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';

import { MastersApi } from '../masters.api';
import { AlertService } from '../../../core/services/alert.service';
import { emailFormatValidator } from '../../../shared/validators/email.validator';
import { PublisherVendor } from '../../../shared/models/inventory.model';
import { MasterKind, MasterKindConfig, MASTER_KINDS } from '../master-kind';

/**
 * Shared publisher/vendor form (replaces avgmasterspublisherpage.jsp,
 * avgmastersvendorpage.jsp and the *modifypage.jsp screens + inventory.js save).
 *
 * Active validation preserved from inventory.js lines 91-126: Code, Name, Address1,
 * Phone, Email required + email format; batch alert "Please Enter {kind} : {fields}".
 * The duplicate publisherContactEmail assignment (bug #11) is intentionally NOT
 * reproduced — the value is set once.
 */
@Component({
  selector: 'app-master-form',
  imports: [ReactiveFormsModule, InputTextModule, ButtonModule],
  templateUrl: './master-form.component.html',
  styleUrl: './master-form.component.scss',
})
export class MasterFormComponent {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(MastersApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly alerts = inject(AlertService);

  readonly cfg: MasterKindConfig;
  readonly isEdit = signal(false);
  readonly saving = signal(false);

  readonly form = this.fb.nonNullable.group({
    publisherID: '',
    publisherCode: ['', Validators.required],
    publisherName: ['', Validators.required],
    publisherAddressLine1: ['', Validators.required],
    publisherAddressLine2: '',
    publisherAddressLine3: '',
    publisherCity: '',
    publisherState: '',
    publisherZipCode: '',
    publisherContactPhone: ['', Validators.required],
    publisherContactEmail: ['', [Validators.required, emailFormatValidator()]],
    contactPerson: '',
    ifscCode: '',
    accountNumber: '',
    bankName: '',
    beneficiaryName: '',
    chequesPayableTo: '',
  });

  /** Required controls -> the label shown in the batch alert (matches the old UI). */
  private readonly requiredLabels: Record<string, string> = {
    publisherCode: 'Code',
    publisherName: 'Name',
    publisherAddressLine1: 'Address1',
    publisherContactPhone: 'Phone',
    publisherContactEmail: 'Email',
  };

  constructor() {
    const kind = (this.route.snapshot.data['kind'] as MasterKind) ?? 'publisher';
    this.cfg = MASTER_KINDS[kind];

    const id = this.route.snapshot.paramMap.get('id');
    if (id && id !== 'new') {
      this.isEdit.set(true);
      this.loadForEdit(id);
    }
  }

  private loadForEdit(publisherID: string): void {
    this.api.getPublishers().subscribe((rows) => {
      const row = rows.find((r) => String(r.publisherID) === String(publisherID));
      if (row) {
        this.form.patchValue(row as Partial<typeof this.form.value>);
      } else {
        this.alerts.failure(`${this.cfg.label} not found.`);
      }
    });
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      const missing = Object.keys(this.requiredLabels)
        .filter((key) => this.form.get(key)?.errors?.['required'])
        .map((key) => this.requiredLabels[key]);
      if (missing.length) {
        this.alerts.failure(`Please Enter ${this.cfg.label} : ${missing.join(', ')}`);
      } else if (this.form.controls.publisherContactEmail.errors?.['emailFormat']) {
        this.alerts.failure('Please Enter Valid Email');
      }
      return;
    }

    const payload: PublisherVendor = {
      ...this.form.getRawValue(),
      isDeleted: 'false',
    };

    this.saving.set(true);
    this.api.saveVendor(payload).subscribe({
      next: (res) => {
        this.saving.set(false);
        if (res.valid !== false) {
          this.alerts.success(res.responseMsg || `${this.cfg.label} saved.`, {
            navigateBack: true,
          });
        }
      },
      error: () => this.saving.set(false),
    });
  }

  cancel(): void {
    this.router.navigate([this.cfg.basePath]);
  }
}
