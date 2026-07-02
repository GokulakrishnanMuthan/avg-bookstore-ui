import { Injectable, signal, computed } from '@angular/core';

/**
 * Global spinner state. Replaces the old .loading_container / .Busyloader_container
 * toggling that every jQuery call did by hand. The interceptor increments on request
 * start and decrements on completion; the shell renders a spinner while active.
 *
 * A counter (not a boolean) keeps the spinner up across overlapping requests.
 */
@Injectable({ providedIn: 'root' })
export class LoadingService {
  private readonly pending = signal(0);

  readonly isLoading = computed(() => this.pending() > 0);

  show(): void {
    this.pending.update((n) => n + 1);
  }

  hide(): void {
    // Guard against underflow if hide() is ever called more than show().
    this.pending.update((n) => (n > 0 ? n - 1 : 0));
  }
}
