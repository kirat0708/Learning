// ============================================================================
// KEY UPDATES FOR entity-disambiguation-focal-entity.component.ts
// ============================================================================

// ADD THESE IMPORTS
import { signal, computed } from '@angular/core';
import { EntityDisambiguationEmptyStateComponent } from '../entity-disambiguation-empty-state/entity-disambiguation-empty-state.component';

// ADD EntityDisambiguationEmptyStateComponent to imports in @Component decorator

export class EntityDisambiguationFocalEntityComponent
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
    return this.bucketedEntities().length > 0 && 
           this.isConfirmedForDisplay().size === 0 &&
           !this.isLoading();
  });

  // ============================================================================
  // UPDATED: onSave() - After successful save, auto-confirm the saved entity
  // ============================================================================
  onSave(): void {
    const currentEntities = this.bucketedEntities();

    if (!currentEntities.length || this.isSaving()) return;

    const payload = this.entityDisambiguationService.preparePayload(
      currentEntities,
      this.originalEntities,
      this.selectedEntity(),
      'focal',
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
          const focalRecords = allRecords.filter(r => r.type === 'FOCALENTITY');

          this.bucketedEntities.set(
            this.entityDisambiguationService.mergePersistedData(
              this.bucketedEntities(),
              focalRecords
            )
          );

          this.snapshotOriginals();
          
          // NEW: Auto-confirm any newly persisted entities
          const confirmedEntities = this.isConfirmedForDisplay();
          this.bucketedEntities().forEach(entity => {
            const isInBackend = focalRecords.some(
              r => r.peId === entity.peId && r.peName === entity.name
            );
            if (isInBackend && entity.identityType && entity.identity) {
              confirmedEntities.add(entity.name);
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
  // NEW: Handle confirmation checkbox toggle (middle panel checkbox)
  // This is called when user checks/unchecks an entity in the middle panel
  // ============================================================================
  toggleConfirmation(entity: FocalEntity, event: Event): void {
    event.stopPropagation();

    const isChecked = (event.target as HTMLInputElement).checked;

    this.isConfirmedForDisplay.update(set => {
      const newSet = new Set(set);
      
      if (isChecked) {
        // When checking, add to confirmed set and emit to parent
        newSet.add(entity.name);
        this.selectedEntityChange.emit(entity);
      } else {
        // When unchecking, remove from confirmed set
        newSet.delete(entity.name);
        this.selectedEntityChange.emit(null);
      }
      
      return newSet;
    });
  }

  // ============================================================================
  // UPDATED: saveEntity() - Auto-confirm newly added entities
  // ============================================================================
  saveEntity(): void {
    this.addEntitySubmitted = true;

    if (!this.newEntity.name?.trim() || !this.newEntity.peId?.trim()) return;

    if (this.isSaving()) return;

    const newFocalEntity: FocalEntity & { _isOptimistic?: boolean } = {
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

    this.lastAddedPeId = newFocalEntity.peId;

    this.bucketedEntities.update(list => [...list, newFocalEntity]);

    this.addEntitySubmitted = false;
    this.resetNewEntity();
    this.closeModal();

    const addPayload: EntityDisambiguationRequest[] = [{
      alertId: this.currentAlertId,
      peId: newFocalEntity.peId,
      peName: newFocalEntity.name,
      identityType: newFocalEntity.identityType,
      identityValue: newFocalEntity.identity,
      type: 'FOCALENTITY',
      typeValue: newFocalEntity.peId,
      isParent: newFocalEntity.isParent,
      parentPeId: null,
      createdBy: 'system',
      updatedBy: 'system'
    }];

    this.isSaving.set(true);

    this.entityDisambiguationService
      .saveEntities(addPayload)
      .pipe(
        switchMap(() =>
          this.entityDisambiguationService.fetchEntities(newFocalEntity.peId)
        ),
        takeUntil(this.destroy$),
        finalize(() => this.isSaving.set(false))
      )
      .subscribe({
        next: (records: EntityDisambiguationRecord[]) => {
          const focalRecords = records.filter(r => r.type === 'FOCALENTITY');
          const confirmed = focalRecords.find(r => r.peName === newFocalEntity.name);

          this.bucketedEntities.update(list =>
            list.map(e =>
              (e.peId === newFocalEntity.peId && e.name === newFocalEntity.name)
                ? {
                    ...e,
                    _isOptimistic: false,
                    identityType: confirmed?.identityType || newFocalEntity.identityType,
                    identity: confirmed?.identityValue || newFocalEntity.identity,
                    isParent: confirmed?.isParent ?? newFocalEntity.isParent
                  }
                : e
            )
          );

          const confirmedRow = this.bucketedEntities().find(
            e => e.peId === newFocalEntity.peId && e.name === newFocalEntity.name
          );

          if (confirmedRow) {
            this.entityAdded.emit(confirmedRow);
            
            // NEW: Auto-confirm the newly added entity
            this.isConfirmedForDisplay.update(set => {
              const newSet = new Set(set);
              newSet.add(confirmedRow.name);
              return newSet;
            });
            
            // Emit to parent to show details
            this.selectedEntityChange.emit(confirmedRow);
          }

          this.snapshotOriginals();
          this.notificationService.showSuccess();
        },

        error: (err) => {
          console.error('Failed to persist new entity', err);

          this.bucketedEntities.update(list =>
            list.filter(
              e => !(e.peId === newFocalEntity.peId && e.name === newFocalEntity.name)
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
          <th>Select</th>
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
        <tr *ngFor="let entity of bucketedEntities()">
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
                   [checked]="isConfirmedForDisplay().has(entity.name)"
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


private mergeLeftPanelEntities(): void {
    const leftPanelKeys = new Set(
      this.leftPanelSelectedEntities.map(e => `${e.peId}__${e.name}`)
    );

    // Keep backend entities + left-panel-selected entities
    let current = this.bucketedEntities().filter(e => {
      const key = `${e.peId}__${e.name}`;
      return this.backendEntityKeys.has(key) || leftPanelKeys.has(key);
    });

    // UNCHECK backend entities that are no longer selected on the left panel
    current = current.map(e => {
      const key = `${e.peId}__${e.name}`;
      const isInLeftPanel = leftPanelKeys.has(key);
      if (!isInLeftPanel && e.isSelected) {
        return { ...e, isSelected: false };
      }
      return e;
    });

    // Add new left-panel selections that aren't already in the table (checkbox unchecked)
    const currentKeys = new Set(current.map(e => `${e.peId}__${e.name}`));
    this.leftPanelSelectedEntities.forEach(leftEntity => {
      const key = `${leftEntity.peId}__${leftEntity.name}`;
      if (!currentKeys.has(key)) {
        current = [...current, { ...leftEntity, isSelected: false }];
      }
    });

    this.bucketedEntities.set(current);
  }

