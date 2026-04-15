# Complete Code Snippets - Ready to Copy/Paste

## File 1: Empty State Component HTML
**File**: `entity-disambiguation-empty-state.component.html`

```html
<div class="disambiguation-container">
  <div class="disambiguation-icon">
    <svg width="80" height="80" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="40" cy="40" r="40" fill="#E8F4F8"/>
      <g transform="translate(20, 25)">
        <path d="M 5 10 L 2 10 L 2 30 L 5 30" stroke="#0078D4" stroke-width="2.5" fill="none" stroke-linecap="round"/>
        <path d="M 35 10 L 38 10 L 38 30 L 35 30" stroke="#0078D4" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      </g>
    </svg>
  </div>
  <h2>Disambiguation!</h2>
  <p>
    What is disambiguation? What action is expected from users? 
    To perform disambiguation, start bucketing entity from the left panel. 
    Also, enrich the identity after bucketing, once you are done with the process, 
    select entity for the Risk Mitigation consideration.
  </p>
</div>
```

---

## File 2: Empty State Component SCSS
**File**: `entity-disambiguation-empty-state.component.scss`

```scss
.disambiguation-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  padding: 40px 20px;
  background: linear-gradient(135deg, #f5f5f5 0%, #f9f9f9 100%);
  border-radius: 8px;
  text-align: center;

  .disambiguation-icon {
    margin-bottom: 24px;
    display: flex;
    align-items: center;
    justify-content: center;

    svg {
      filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.08));
    }
  }

  h2 {
    margin: 16px 0 12px 0;
    font-size: 20px;
    font-weight: 600;
    color: #222;
    letter-spacing: -0.3px;
  }

  p {
    max-width: 420px;
    color: #666;
    font-size: 14px;
    line-height: 1.6;
    margin: 0;
    font-weight: 400;

    @media (max-width: 768px) {
      font-size: 13px;
      max-width: 300px;
    }
  }
}
```

---

## File 3: Empty State Component TypeScript
**File**: `entity-disambiguation-empty-state.component.ts`

```typescript
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-entity-disambiguation-empty-state',
  templateUrl: './entity-disambiguation-empty-state.component.html',
  styleUrls: ['./entity-disambiguation-empty-state.component.scss'],
  standalone: true,
  imports: [CommonModule]
})
export class EntityDisambiguationEmptyStateComponent {}
```

---

## File 4: Parent Component - Key Additions

**Location**: Top of `alert-entity-disambiguation.component.ts`

```typescript
import { signal, computed } from '@angular/core';
import { EntityDisambiguationEmptyStateComponent } from './entity-disambiguation-empty-state/entity-disambiguation-empty-state.component';
```

**In @Component decorator**, add to imports array:
```typescript
imports: [
  CommonModule,
  FormsModule,
  EntityDisambiguationFocalEntityComponent,
  EntityDisambiguationCounterPartyComponent,
  EntityDisambiguationEmptyStateComponent  // ADD THIS
]
```

**Inside class declaration**, add these new signals and methods:

```typescript
// Track persisted data status
private hasPersistedFocalData = signal(false);
private hasPersistedCounterData = signal(false);

// Determine if focal empty state should show
showFocalEmptyState = computed(() => {
  const selectedData = this.focalEntityData[this.selectedDataKey];
  const hasPersisted = selectedData?.focalEntities?.some(e => 
    e.identityType && e.identityType.trim() !== ''
  ) ?? false;
  
  return this.activeTab === 'focal' && 
         this.selectedFocalEntities.length === 0 &&
         !hasPersisted;
});

// Determine if counter empty state should show
showCounterEmptyState = computed(() => {
  const selectedData = this.counterPartyData[this.selectedDataKey];
  const hasPersisted = selectedData?.counterParties?.some(cp =>
    cp.identityType && cp.identityType.trim() !== ''
  ) ?? false;
  
  return this.activeTab === 'counter' && 
         this.selectedCounterParties.length === 0 &&
         !hasPersisted;
});

// Update persisted data flags after loading
private updatePersistedDataFlags(): void {
  this.hasPersistedFocalData.set(
    Object.values(this.focalEntityData).some(fg =>
      fg.focalEntities?.some(e => e.identityType && e.identityType.trim() !== '')
    )
  );

  this.hasPersistedCounterData.set(
    Object.values(this.counterPartyData).some(cg =>
      cg.counterParties?.some(e => e.identityType && e.identityType.trim() !== '')
    )
  );
}
```

**Replace existing `selectFocalEntity()` method:**
```typescript
selectFocalEntity(entity: FocalEntity): void {
  entity.isSelected = !entity.isSelected;

  if (entity.isSelected) {
    if (!this.selectedFocalEntities.some(e => e.name === entity.name)) {
      this.selectedFocalEntities.push(entity);
    }
  } else {
    this.selectedFocalEntities = this.selectedFocalEntities.filter(
      e => e.name !== entity.name
    );
  }

  // NOTE: Don't fetch details here - wait for middle panel confirmation
}
```

**Replace existing `selectCounterParty()` method:**
```typescript
selectCounterParty(entity: CounterParty): void {
  entity.isSelected = !entity.isSelected;

  if (entity.isSelected) {
    if (!this.selectedCounterParties.some(e => e.peId === entity.peId)) {
      this.selectedCounterParties.push(entity);
    }
  } else {
    this.selectedCounterParties = this.selectedCounterParties.filter(
      e => e.peId !== entity.peId
    );
  }

  // NOTE: Don't fetch details here - wait for middle panel confirmation
}
```

**Replace existing `setActiveTab()` method:**
```typescript
setActiveTab(tab: 'focal' | 'counter'): void {
  this.activeTab = tab;

  if (tab === 'focal') {
    if (this.selectedFocalEntities.length > 0) {
      this.fetchPartyDetails(this.selectedFocalEntities, 'focalparty');
    } else {
      this.focalPartyDetails = [];
    }
  } else {
    if (this.selectedCounterParties.length > 0) {
      this.fetchPartyDetails(this.selectedCounterParties, 'counterparty');
    } else {
      this.counterPartyDetails = [];
    }
  }
}
```

**In `loadSamplingData()` method**, add this after `storeOriginalValues()`:
```typescript
// NEW: Update persisted data flags
this.updatePersistedDataFlags();
```

---

## File 5: Parent Component HTML - Middle Panel Update

**Location**: In `alert-entity-disambiguation.component.html`, replace the middle-panel div:

```html
<div class="middle-panel">
  <!-- FOCAL ENTITY TAB -->
  <ng-container *ngIf="activeTab === 'focal'">
    <!-- Show empty state if no data and no selections -->
    <app-entity-disambiguation-empty-state 
      *ngIf="showFocalEmptyState()">
    </app-entity-disambiguation-empty-state>

    <!-- Show focal entity child component only when there's data or selections -->
    <app-entity-disambiguation-focal-entity
      *ngIf="!showFocalEmptyState()"
      [focalEntityData]="focalEntityData[selectedDataKey]"
      (selectedEntityChange)="onFocalEntitySelected($event)"
      (flagQualityIssueChange)="onFlagQualityIssueChangedFromChild($event)"
      (markAsParentChange)="onMarkAsParentFromChild($event)">
    </app-entity-disambiguation-focal-entity>
  </ng-container>

  <!-- COUNTER PARTY TAB -->
  <ng-container *ngIf="activeTab === 'counter'">
    <!-- Show empty state if no data and no selections -->
    <app-entity-disambiguation-empty-state 
      *ngIf="showCounterEmptyState()">
    </app-entity-disambiguation-empty-state>

    <!-- Show counter party child component only when there's data or selections -->
    <app-entity-disambiguation-counter-party
      *ngIf="!showCounterEmptyState()"
      [counterPartyData]="counterPartyData[selectedParentKey]"
      [selectedParentKey]="selectedParentKey"
      [selectedCounterId]="selectedCounterDropdownId"
      (selectedEntityChange)="onCounterPartySelected($event)"
      (markAsParentChange)="onMarkAsParentFromChild($event)">
    </app-entity-disambiguation-counter-party>
  </ng-container>
</div>
```

---

## File 6: Focal Entity Child Component - Additions

**Location**: `entity-disambiguation-focal-entity.component.ts`

**Add to imports:**
```typescript
import { signal, computed } from '@angular/core';
import { EntityDisambiguationEmptyStateComponent } from '../entity-disambiguation-empty-state/entity-disambiguation-empty-state.component';
```

**Add to @Component imports array:**
```typescript
imports: [CommonModule, FormsModule, EntityDisambiguationEmptyStateComponent]
```

**Add to class - new signals:**
```typescript
// Track which entities are "confirmed" (checkbox in middle panel)
isConfirmedForDisplay = signal<Set<string>>(new Set());

// Show empty state if no entities are confirmed
shouldShowEmptyState = computed(() => {
  return this.bucketedEntities().length > 0 && 
         this.isConfirmedForDisplay().size === 0 &&
         !this.isLoading();
});
```

**Add new method to class:**
```typescript
toggleConfirmation(entity: FocalEntity, event: Event): void {
  event.stopPropagation();

  const isChecked = (event.target as HTMLInputElement).checked;

  this.isConfirmedForDisplay.update(set => {
    const newSet = new Set(set);
    
    if (isChecked) {
      newSet.add(entity.name);
      this.selectedEntityChange.emit(entity);
    } else {
      newSet.delete(entity.name);
      this.selectedEntityChange.emit(null);
    }
    
    return newSet;
  });
}
```

**In `onSave()` method**, before `this.notificationService.showSuccess()`, add:
```typescript
// Auto-confirm any newly persisted entities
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
```

**In `saveEntity()` method**, before `this.snapshotOriginals()`, add:
```typescript
// Auto-confirm the newly added entity
this.isConfirmedForDisplay.update(set => {
  const newSet = new Set(set);
  newSet.add(confirmedRow.name);
  return newSet;
});

// Emit to parent to show details
this.selectedEntityChange.emit(confirmedRow);
```

---

## File 7: Focal Entity Child Component HTML - Table Section Update

**Location**: In `entity-disambiguation-focal-entity.component.html`, replace the table-wrapper div:

```html
<div class="table-wrapper" *ngIf="!isLoading()">
  <!-- Show empty state if no entities are confirmed -->
  <app-entity-disambiguation-empty-state
    *ngIf="shouldShowEmptyState()">
  </app-entity-disambiguation-empty-state>

  <!-- Show table if there are confirmed entities -->
  <table *ngIf="!shouldShowEmptyState()">
    <colgroup>
      <col class="col-select" />
      <col class="col-entity-name" />
      <col class="col-mark-parent" />
      <col class="col-identity-type" />
      <col class="col-identifier" />
      <col class="col-docs" />
      <col class="col-confirm" />
      <col class="col-action" />
    </colgroup>

    <thead>
      <tr>
        <th class="select-col">Select</th>
        <th>Entity Name</th>
        <th class="parent-col">Mark Parent</th>
        <th>Identity Type</th>
        <th>Identifier</th>
        <th>Docs</th>
        <th class="confirm-col">Confirm</th>
        <th>Action</th>
      </tr>
    </thead>

    <tbody>
      <tr *ngFor="let entity of bucketedEntities()"
          [class.selected]="entity.isSelected"
          [class.optimistic-row]="entity['_isOptimistic']"
          (click)="selectEntity(entity)">
        <td class="select-col">
          <input type="checkbox"
                 [checked]="entity.isSelected"
                 (change)="toggleSelection(entity, $event)"
                 (click)="$event.stopPropagation()">
        </td>
        <td>{{ entity.name }}</td>
        <td class="parent-col">
          <input type="checkbox"
                 [checked]="entity.isParent"
                 (change)="toggleParent(entity, $event)"
                 (click)="$event.stopPropagation()">
        </td>
        <td>
          <select [(ngModel)]="entity.identityType"
                  class="identity-type-select"
                  (click)="$event.stopPropagation()">
            <option *ngFor="let type of identityTypes" [value]="type">
              {{ type }}
            </option>
          </select>
        </td>
        <td>
          <input type="text"
                 [(ngModel)]="entity.identity"
                 class="identity-input"
                 (click)="$event.stopPropagation()">
        </td>
        <td></td>
        <!-- NEW COLUMN: Confirmation checkbox -->
        <td class="confirm-col">
          <input type="checkbox"
                 [checked]="isConfirmedForDisplay().has(entity.name)"
                 (change)="toggleConfirmation(entity, $event)"
                 (click)="$event.stopPropagation()"
                 title="Check to show details in right panel">
        </td>
        <td>
          <button class="action-btn"
                  (click)="onActionMenu($event, entity)">···</button>
          <div class="action-menu"
               *ngIf="showActionMenu && activeEntity?.peId === entity.peId"
               [style.top.px]="menuPosition?.top"
               [style.left.px]="menuPosition?.left">
            <div class="menu-item"
                 (click)="onMarkAsParent(entity, $event)">
              Set as parent
            </div>
          </div>
        </td>
      </tr>
    </tbody>
  </table>

  <!-- Save button - show only if table is visible -->
  <div class="save-button-container" *ngIf="!shouldShowEmptyState()">
    <span class="save-hint" *ngIf="isSaving()">
      <span class="spinner"></span>
      Saving changes…
    </span>
    <button class="save-button"
            (click)="onSave()"
            [disabled]="isSaving()"
            [class.save-button--saving]="isSaving()">
      {{ isSaving() ? 'Saving…' : 'Save' }}
    </button>
  </div>
</div>
```

---

## File 8: Optional CSS Enhancement

Add to `entity-disambiguation-focal-entity.component.scss`:

```scss
.confirm-col {
  text-align: center;
  width: 80px;
  
  input[type="checkbox"] {
    cursor: pointer;
    
    &:hover {
      opacity: 0.8;
    }
  }
}

.col-confirm {
  width: 80px;
}
```

---

## File 9: Counter Party Component - Apply Same Pattern

Apply the exact same changes as the focal entity component, with these replacements:
- `FocalEntity` → `CounterParty`
- `entity.name` → `entity.peId`
- `bucketedEntities` → `displayedEntities`
- All else stays the same

---

## Summary

Total changes required:
- ✅ 1 new component (empty state)
- ✅ 1 parent component update (6 methods, 2 signals, HTML update)
- ✅ 2 child component updates (same pattern applied twice)

Total LOC: ~150 lines of new code + configuration
Estimated time: 1-2 hours
