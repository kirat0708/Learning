# Empty State Implementation - Quick Reference

## Files to Create/Modify

### 1. NEW FILES (Create these)
```
src/app/components/entity-disambiguation/
├── entity-disambiguation-empty-state/
│   ├── entity-disambiguation-empty-state.component.ts
│   ├── entity-disambiguation-empty-state.component.html
│   └── entity-disambiguation-empty-state.component.scss
```

### 2. MODIFIED FILES (Update existing)
```
src/app/components/entity-disambiguation/
├── alert-entity-disambiguation.component.ts         [Key Changes]
├── alert-entity-disambiguation.component.html       [Key Changes]
├── entity-disambiguation-focal-entity/
│   ├── entity-disambiguation-focal-entity.component.ts    [Key Changes]
│   └── entity-disambiguation-focal-entity.component.html  [Key Changes]
└── entity-disambiguation-counter-party/
    ├── entity-disambiguation-counter-party.component.ts   [Key Changes]
    └── entity-disambiguation-counter-party.component.html [Key Changes]
```

---

## Step-by-Step Implementation

### Phase 1: Create Empty State Component (5 minutes)
1. Create the three files listed above
2. Use the code from:
   - `entity-disambiguation-empty-state.component.ts`
   - `entity-disambiguation-empty-state.component.html`
   - `entity-disambiguation-empty-state.component.scss`

### Phase 2: Update Parent Component (15 minutes)

**Changes in `alert-entity-disambiguation.component.ts`:**

Add to imports:
```typescript
import { signal, computed } from '@angular/core';
import { EntityDisambiguationEmptyStateComponent } from './entity-disambiguation-empty-state/entity-disambiguation-empty-state.component';
```

Add to @Component decorator imports array:
```typescript
imports: [
  CommonModule,
  FormsModule,
  EntityDisambiguationFocalEntityComponent,
  EntityDisambiguationCounterPartyComponent,
  EntityDisambiguationEmptyStateComponent  // ADD THIS
]
```

Add these new signals and computed properties to the class:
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
```

Update `selectFocalEntity()` method - REMOVE the `fetchPartyDetails()` call:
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

  // REMOVED: this.fetchPartyDetails(this.selectedFocalEntities, 'focalparty');
}
```

Update `selectCounterParty()` method - REMOVE the `fetchPartyDetails()` call:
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

  // REMOVED: this.fetchPartyDetails(this.selectedCounterParties, 'counterparty');
}
```

Add new method to update persisted data flags:
```typescript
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

In `loadSamplingData()` method, add after `storeOriginalValues()`:
```typescript
this.updatePersistedDataFlags();
```

Update `setActiveTab()` method:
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

**Changes in `alert-entity-disambiguation.component.html`:**

Replace the middle panel section:
```html
<div class="middle-panel">
  <!-- FOCAL ENTITY TAB -->
  <ng-container *ngIf="activeTab === 'focal'">
    <app-entity-disambiguation-empty-state 
      *ngIf="showFocalEmptyState()">
    </app-entity-disambiguation-empty-state>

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
    <app-entity-disambiguation-empty-state 
      *ngIf="showCounterEmptyState()">
    </app-entity-disambiguation-empty-state>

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

### Phase 3: Update Child Components (20 minutes each)

**Changes in `entity-disambiguation-focal-entity.component.ts`:**

Add imports:
```typescript
import { signal, computed } from '@angular/core';
import { EntityDisambiguationEmptyStateComponent } from '../entity-disambiguation-empty-state/entity-disambiguation-empty-state.component';
```

Add to @Component imports array:
```typescript
imports: [CommonModule, FormsModule, EntityDisambiguationEmptyStateComponent]
```

Add new signals:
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

Add new method:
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

Update `saveEntity()` method - Add this before `this.snapshotOriginals()`:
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

Update `onSave()` method - Add this before `this.notificationService.showSuccess()`:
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

**Changes in `entity-disambiguation-focal-entity.component.html`:**

Replace the table wrapper section:
```html
<div class="table-wrapper" *ngIf="!isLoading()">
  <!-- Show empty state if nothing confirmed -->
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
        <th>Confirm</th>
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
                 title="Check to show in details panel">
        </td>
        <td>
          <button class="action-btn" (click)="onActionMenu($event, entity)">···</button>
          <div class="action-menu"
               *ngIf="showActionMenu && activeEntity?.peId === entity.peId"
               [style.top.px]="menuPosition?.top"
               [style.left.px]="menuPosition?.left">
            <div class="menu-item" (click)="onMarkAsParent(entity, $event)">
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

**Do the same for counter-party component** - Replace `FocalEntity` with `CounterParty` and `entity.name` with `entity.peId`.

---

## CSS Addition (Optional - For better styling)

Add to your component SCSS files:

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

// Table column sizing
.col-confirm {
  width: 80px;
}
```

---

## Testing User Flow

### Test 1: Initial Load
1. Open alert with no persisted data
2. ✅ Should show empty state in middle panel
3. ✅ Should NOT show right panel details

### Test 2: Select from Left Panel
1. Click entity in left panel
2. ✅ Entity appears in middle panel (unchecked)
3. ✅ Right panel stays empty

### Test 3: Confirm from Middle Panel
1. Check the confirmation checkbox in middle panel
2. ✅ Entity appears in right panel with details
3. ✅ Empty state disappears

### Test 4: Add New Entity
1. Click "Add Entity" button
2. Fill form and save
3. ✅ New entity appears in middle panel and is auto-confirmed
4. ✅ Details appear in right panel immediately
5. ✅ Empty state is hidden

### Test 5: After Refresh
1. Refresh the page
2. ✅ Saved entities show in middle panel
3. ✅ Empty state is NOT shown
4. ✅ Details show for confirmed entities

### Test 6: Switch Tabs
1. Switch between Focal Entity and Counter Party tabs
2. ✅ Empty state shows if no entities confirmed
3. ✅ Selections are maintained per tab

---

## Common Issues & Solutions

### Issue: Empty state not showing
**Solution**: Check that `showFocalEmptyState` computed is returning true:
- Verify `selectedFocalEntities.length === 0`
- Verify no entities have `identityType` and `identity` set

### Issue: Confirmed entities disappearing on refresh
**Solution**: Ensure `updatePersistedDataFlags()` is called after loading data

### Issue: Details showing without confirmation
**Solution**: Make sure child component only emits `selectedEntityChange` in `toggleConfirmation()`, not in the initial selection

---

## Summary of Key Changes

| Component | Change | Impact |
|-----------|--------|--------|
| Parent | Added `showFocalEmptyState` computed | Controls visibility of empty state |
| Parent | Removed `fetchPartyDetails()` from `selectFocalEntity()` | Prevents right panel from showing prematurely |
| Child (Focal) | Added `isConfirmedForDisplay` signal | Tracks which entities are confirmed |
| Child (Focal) | Added `toggleConfirmation()` method | Handles checkbox in middle panel |
| Child (Focal) | Added new table column | Shows confirmation checkbox |
| Both | Added empty state component | Shows disambiguation message |



private mergeLeftPanelEntities(): void {
    const leftPanelKeys = new Set(
      this.leftPanelSelectedEntities.map(e => `${e.peId}__${e.name}`)
    );

    // Keep all backend entities + any left-panel-selected entities
    let current = this.bucketedEntities().filter(e => {
      const key = `${e.peId}__${e.name}`;
      return this.backendEntityKeys.has(key) || leftPanelKeys.has(key);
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
