// ============================================================================
// KEY UPDATES FOR entity-disambiguation-counter-party.component.ts
// Apply same pattern as focal entity component
// ============================================================================

import { signal, computed } from '@angular/core';
import { EntityDisambiguationEmptyStateComponent } from '../entity-disambiguation-empty-state/entity-disambiguation-empty-state.component';

export class EntityDisambiguationCounterPartyComponent
  implements OnInit, OnChanges, OnDestroy {

  // ... existing code ...

  // ============================================================================
  // NEW: Track which entities are "confirmed" (checkbox in middle panel)
  // ============================================================================
  isConfirmedForDisplay = signal<Set<string>>(new Set());

  // ============================================================================
  // NEW: Computed signal - show empty state if no entities are confirmed
  // ============================================================================
  shouldShowEmptyState = computed(() => {
    return this.displayedEntities().length > 0 && 
           this.isConfirmedForDisplay().size === 0 &&
           !this.isLoading();
  });

  // ============================================================================
  // NEW: Handle confirmation checkbox toggle (middle panel checkbox)
  // ============================================================================
  toggleConfirmation(entity: CounterParty, event: Event): void {
    event.stopPropagation();

    const isChecked = (event.target as HTMLInputElement).checked;

    this.isConfirmedForDisplay.update(set => {
      const newSet = new Set(set);
      
      if (isChecked) {
        // When checking, add to confirmed set and emit to parent
        newSet.add(entity.peId);
        this.selectedEntityChange.emit(entity);
      } else {
        // When unchecking, remove from confirmed set
        newSet.delete(entity.peId);
        this.selectedEntityChange.emit(null);
      }
      
      return newSet;
    });
  }

  // ============================================================================
  // UPDATED: onSave() - After successful save, auto-confirm the saved entities
  // ============================================================================
  onSave(): void {
    const currentEntities = this.allEntities();

    if (!currentEntities.length || this.isSaving()) return;

    const parentEntityRef = { peId: this.selectedDataKey };

    const payload = this.entityDisambiguationService.preparePayload(
      currentEntities,
      this.originalEntities,
      this.selectedEntity(),
      'counter',
      this.currentAlertId
    );

    if (!payload || payload.length === 0) {
      this.notificationService.showError('No changes to save.');
      return;
    }

    this.isSaving.set(true);

    const uniqueTypeValues = [
      ...new Set(payload.map(p => p.peId).filter(id => !!id))
    ];

    this.entityDisambiguationService
      .saveEntities(payload)
      .pipe(
        switchMap(() => {
          const refetchRequests = uniqueTypeValues.map(typeValue =>
            this.entityDisambiguationService.fetchEntities(typeValue)
          );

          return forkJoin(refetchRequests).pipe(
            map((allResults: EntityDisambiguationRecord[][]) => allResults.flat())
          );
        }),
        takeUntil(this.destroy$),
        finalize(() => this.isSaving.set(false))
      )
      .subscribe({
        next: (allRecords: EntityDisambiguationRecord[]) => {
          const counterRecords = allRecords.filter(r => 
            r.type === 'COUNTERPARTY' && uniqueTypeValues.includes(r.peId)
          );

          this.allEntities.set(
            this.entityDisambiguationService.mergePersistedData(
              this.allEntities(),
              counterRecords
            )
          );

          this.snapshotOriginals();
          
          // NEW: Auto-confirm any newly persisted entities
          const confirmedEntities = this.isConfirmedForDisplay();
          this.allEntities().forEach(entity => {
            const isInBackend = counterRecords.some(
              r => r.peId === entity.peId && r.peName === entity.name
            );
            if (isInBackend && entity.identityType && entity.identity) {
              confirmedEntities.add(entity.peId);
            }
          });
          this.isConfirmedForDisplay.set(new Set(confirmedEntities));

          this.notificationService.showSuccess();
        },

        error: (err) => {
          console.error('Save failed', err);
          this.notificationService.showError('Failed to save changes. Please try again.');
        }
      });
  }

  // ============================================================================
  // UPDATED: saveEntity() - Auto-confirm newly added entities
  // ============================================================================
  saveEntity(): void {
    this.addEntitySubmitted = true;

    if (!this.newEntity.name?.trim() || !this.newEntity.peId?.trim()) return;

    if (this.isSaving()) return;

    const newCounterParty: CounterParty & { _isOptimistic?: boolean } = {
      name: this.newEntity.name.trim(),
      peId: this.newEntity.peId.trim(),
      identityType: this.newEntity.identityType,
      identity: this.newEntity.identity,
      isSelected: false,
      totalTransactionCount: 0,
      totalAmount: '0',
      addresses: [],
      country: '',
      isParent: this.newEntity.isParent || false,
      transactions: [],
      _isOptimistic: true
    };

    this.lastAddedPeId = newCounterParty.peId;

    this.allEntities.update(list => [...list, newCounterParty]);

    this.addEntitySubmitted = false;
    this.resetNewEntity();
    this.closeModal();

    const addPayload: EntityDisambiguationRequest[] = [{
      alertId: this.currentAlertId,
      peId: newCounterParty.peId,
      peName: newCounterParty.name,
      identityType: newCounterParty.identityType,
      identityValue: newCounterParty.identity,
      type: 'COUNTERPARTY',
      typeValue: newCounterParty.peId,
      isParent: newCounterParty.isParent,
      parentPeId: this.selectedDataKey || null,
      createdBy: 'system',
      updatedBy: 'system'
    }];

    this.isSaving.set(true);

    this.entityDisambiguationService
      .saveEntities(addPayload)
      .pipe(
        switchMap(() =>
          this.entityDisambiguationService.fetchEntities(newCounterParty.peId)
        ),
        takeUntil(this.destroy$),
        finalize(() => this.isSaving.set(false))
      )
      .subscribe({
        next: (records: EntityDisambiguationRecord[]) => {
          const counterRecords = records.filter(r => 
            r.type === 'COUNTERPARTY' && r.peId === newCounterParty.peId
          );

          const confirmed = counterRecords.find(r => r.peName === newCounterParty.name);

          this.allEntities.update(list =>
            list.map(e =>
              (e.peId === newCounterParty.peId && e.name === newCounterParty.name)
                ? {
                    ...e,
                    _isOptimistic: false,
                    identityType: confirmed?.identityType || newCounterParty.identityType,
                    identity: confirmed?.identityValue || newCounterParty.identity,
                    isParent: confirmed?.isParent ?? newCounterParty.isParent
                  }
                : e
            )
          );

          const confirmedRow = this.allEntities().find(
            e => e.peId === newCounterParty.peId && e.name === newCounterParty.name
          );

          if (confirmedRow) {
            this.entityAdded.emit(confirmedRow);
            
            // NEW: Auto-confirm the newly added entity
            this.isConfirmedForDisplay.update(set => {
              const newSet = new Set(set);
              newSet.add(confirmedRow.peId);
              return newSet;
            });
            
            // Emit to parent to show details
            this.selectedEntityChange.emit(confirmedRow);
          }

          this.snapshotOriginals();
          this.notificationService.showSuccess();
        },

        error: (err) => {
          console.error('Failed to persist new counter-party', err);

          this.allEntities.update(list =>
            list.filter(
              e => !(e.peId === newCounterParty.peId && e.name === newCounterParty.name)
            )
          );

          this.notificationService.showError('Failed to add entity. Please try again.');
        }
      });
  }

  // ============================================================================
  // UPDATED: In template, update the table display logic
  // ============================================================================
  // Replace the table wrapper section with code that shows:
  // 1. Empty state if no entities confirmed
  // 2. The table with a "Confirm" column showing checkboxes

  /*
  <div class="table-wrapper" *ngIf="!isLoading()">
    <!-- Show empty state if nothing confirmed -->
    <app-entity-disambiguation-empty-state
      *ngIf="shouldShowEmptyState()">
    </app-entity-disambiguation-empty-state>

    <!-- Show table if there are confirmed entities or loading -->
    <table *ngIf="!shouldShowEmptyState()">
      <thead>
        <tr>
          <th>
            <input type="checkbox" [checked]="isAllSelectedComputed()"
                   (change)="toggleAllSelection($event)">
          </th>
          <th>Entity Name</th>
          <th class="parent-col">Mark Parent</th>
          <th>Identity Type</th>
          <th>Identifier</th>
          <th>Docs</th>
          <!-- NEW COLUMN -->
          <th>Confirm for Details</th>
          <th>Action</th>
        </tr>
      </thead>
      <tbody>
        <tr *ngFor="let entity of displayedEntities()">
          <td>
            <input type="checkbox"
                   [checked]="entity.isSelected"
                   (change)="toggleSelection(entity, $event)">
          </td>
          <td>{{ entity.name }}</td>
          <!-- ... other columns ... -->
          <!-- NEW COLUMN: Confirmation checkbox -->
          <td>
            <input type="checkbox"
                   [checked]="isConfirmedForDisplay().has(entity.peId)"
                   (change)="toggleConfirmation(entity, $event)">
          </td>
          <td>
            <button class="action-btn" (click)="onActionMenu($event, entity)">···</button>
          </td>
        </tr>
      </tbody>
    </table>

    <!-- Save button -->
    <div class="save-button-container" *ngIf="!shouldShowEmptyState()">
      <button class="save-button" (click)="onSave()" [disabled]="isSaving()">
        {{ isSaving() ? 'Saving…' : 'Save' }}
      </button>
    </div>
  </div>
  */
}
