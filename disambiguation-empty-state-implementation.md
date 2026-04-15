# Disambiguation Empty State Implementation Guide

## Overview
This guide implements the empty state (disambiguation screen) for your Alert Entity Disambiguation component with the following logic:

### User Flow:
1. **Initial State**: When backend is empty and no entity is selected → Show disambiguation screen
2. **Left Panel Selection**: Select an entity from left panel → Appears in middle panel (unchecked)
3. **Middle Panel Checkbox**: Check the checkbox in middle panel → Entity appears in right panel
4. **Save to Backend**: Save new entity from middle panel → Becomes persistent
5. **After Refresh**: Reopening alert shows saved entity in middle panel (NO disambiguation screen)

---

## Implementation Steps

### Step 1: Add Empty State Component
Create `empty-state.component.ts` to display the disambiguation screen:

```typescript
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-entity-disambiguation-empty-state',
  template: `
    <div class="disambiguation-container">
      <div class="disambiguation-icon">
        <!-- Use your SVG or img -->
        <svg width="80" height="80" viewBox="0 0 80 80" fill="none">
          <rect width="80" height="80" rx="40" fill="#E8F4F8"/>
          <path d="M40 20V60M20 40H60" stroke="#0078D4" stroke-width="3" stroke-linecap="round"/>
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
  `,
  styles: [`
    .disambiguation-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      height: 100%;
      padding: 40px 20px;
      background: #f5f5f5;
      border-radius: 8px;
    }

    .disambiguation-icon {
      margin-bottom: 24px;
    }

    h2 {
      margin: 16px 0 8px 0;
      font-size: 20px;
      font-weight: 600;
      color: #222;
    }

    p {
      max-width: 400px;
      text-align: center;
      color: #666;
      font-size: 14px;
      line-height: 1.6;
      margin: 0;
    }
  `],
  standalone: true,
  imports: [CommonModule]
})
export class EntityDisambiguationEmptyStateComponent {}
```

---

### Step 2: Update Parent Component (Alert-Entity-Disambiguation)

#### Key Changes:

**A. Add Computed Signals for Empty State Check**

```typescript
// In alert-entity-disambiguation.component.ts

// Determine if we should show empty state for focal entity
showFocalEmptyState = computed(() => {
  const selectedData = this.focalEntityData[this.selectedDataKey];
  // Show empty state if:
  // 1. No persisted records (backend is empty)
  // 2. No entities selected in current tab
  return !selectedData?.focalEntities?.some(e => 
    this.selectedFocalEntities.some(s => s.name === e.name)
  ) && this.activeTab === 'focal';
});

// Determine if we should show empty state for counter party
showCounterEmptyState = computed(() => {
  return this.selectedCounterParties.length === 0 && 
         this.activeTab === 'counter' &&
         !this.counterPartyData[this.selectedDataKey]?.counterParties?.some(cp =>
           cp.identityType && cp.identityType.trim() !== ''
         );
});
```

**B. Add Logic to Track Backend Data**

```typescript
// Track if backend has confirmed data
private hasPersistedFocalData = signal(false);
private hasPersistedCounterData = signal(false);

// Update after successful fetch in loadPersistedData()
private updatePersistedDataFlags(): void {
  this.hasPersistedFocalData.set(
    Object.values(this.focalEntityData).some(fg => 
      fg.focalEntities?.some(e => e.identityType && e.identity)
    )
  );
  
  this.hasPersistedCounterData.set(
    Object.values(this.counterPartyData).some(cg =>
      cg.counterParties?.some(e => e.identityType && e.identity)
    )
  );
}
```

**C. Update Left Panel Selection Logic**

When entity is selected from left panel, it should NOT automatically appear in right panel:

```typescript
selectFocalEntity(entity: FocalEntity): void {
  entity.isSelected = !entity.isSelected;

  if (entity.isSelected) {
    // Add to selection array ONLY (middle panel)
    if (!this.selectedFocalEntities.some(e => e.name === entity.name)) {
      this.selectedFocalEntities.push(entity);
    }
  } else {
    // Remove from selection
    this.selectedFocalEntities = this.selectedFocalEntities.filter(
      e => e.name !== entity.name
    );
  }

  // DO NOT fetch party details yet - wait for middle panel checkbox
}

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

  // DO NOT fetch party details yet
}
```

---

### Step 3: Update Child Components (Focal & Counter Party)

#### Focal Entity Component Changes:

**Track Selection State Separately**

```typescript
// In entity-disambiguation-focal-entity.component.ts

// Separate signal for "checked" status (middle panel checkbox)
isConfirmedForDisplay = signal<Set<string>>(new Set());

// Update your selection logic:
onFocalEntitySelected(entity: FocalEntity | null): void {
  if (entity) {
    // Mark as "confirmed for display" (checked in middle panel)
    this.isConfirmedForDisplay.update(set => {
      const newSet = new Set(set);
      newSet.add(entity.name);
      return newSet;
    });

    // NOW fetch party details
    this.fetchPartyDetails([entity], 'focalparty');
  } else {
    // Remove from confirmed set
    this.isConfirmedForDisplay.set(new Set());
  }
}

// Update checkbox toggle:
toggleConfirmation(entity: FocalEntity, event: Event): void {
  const isChecked = (event.target as HTMLInputElement).checked;
  
  this.isConfirmedForDisplay.update(set => {
    const newSet = new Set(set);
    if (isChecked) {
      newSet.add(entity.name);
      // Fetch details when checked
      this.fetchPartyDetails([entity], 'focalparty');
    } else {
      newSet.delete(entity.name);
      // Clear details when unchecked
    }
    return newSet;
  });
}
```

**Update HTML Template**

```html
<!-- In entity-disambiguation-focal-entity.component.html -->

<!-- Show empty state if no entities confirmed for display -->
<div class="empty-state-container" 
     *ngIf="!isConfirmedForDisplay().size && !isLoading()">
  <app-entity-disambiguation-empty-state></app-entity-disambiguation-empty-state>
</div>

<!-- Show table only if there are entities -->
<div class="table-wrapper" *ngIf="isLoading() || isConfirmedForDisplay().size">
  <!-- ... existing table code ... -->
</div>
```

#### Counter Party Component Changes:

Apply same pattern to counter-party component.

---

### Step 4: Update Parent Template

```html
<!-- In alert-entity-disambiguation.component.html -->

<div class="middle-panel">
  <!-- FOCAL ENTITY TAB -->
  <ng-container *ngIf="activeTab === 'focal'">
    <!-- Show empty state if no backend data AND no selections -->
    <app-entity-disambiguation-empty-state 
      *ngIf="showFocalEmptyState() && !hasPersistedFocalData()">
    </app-entity-disambiguation-empty-state>

    <!-- Show focal entity child component -->
    <app-entity-disambiguation-focal-entity
      *ngIf="!showFocalEmptyState() || hasPersistedFocalData()"
      [focalEntityData]="focalEntityData[selectedDataKey]"
      (selectedEntityChange)="onFocalEntitySelected($event)"
      (flagQualityIssueChange)="onFlagQualityIssueChangedFromChild($event)"
      (markAsParentChange)="onMarkAsParentFromChild($event)">
    </app-entity-disambiguation-focal-entity>
  </ng-container>

  <!-- COUNTER PARTY TAB -->
  <ng-container *ngIf="activeTab === 'counter'">
    <app-entity-disambiguation-empty-state 
      *ngIf="showCounterEmptyState() && !hasPersistedCounterData()">
    </app-entity-disambiguation-empty-state>

    <app-entity-disambiguation-counter-party
      *ngIf="!showCounterEmptyState() || hasPersistedCounterData()"
      [counterPartyData]="counterPartyData[selectedParentKey]"
      [selectedParentKey]="selectedParentKey"
      [selectedCounterId]="selectedCounterDropdownId"
      (selectedEntityChange)="onCounterPartySelected($event)"
      (markAsParentChange)="onMarkAsParentFromChild($event)">
    </app-entity-disambiguation-counter-party>
  </ng-container>
</div>

<!-- RIGHT PANEL: Only show details if confirmed (checked) -->
<div class="right-panel">
  <!-- Only display content if entities are confirmed from middle panel -->
  <div *ngIf="activeTab === 'focal' && selectedFocalEntities.length === 0 && !isPartyDetailsLoading">
    <div class="placeholder">No entity selected from middle panel</div>
  </div>
  
  <!-- Show details only for confirmed entities -->
  <div *ngIf="activeTab === 'focal' && focalPartyDetails.length > 0">
    <!-- ... existing details code ... -->
  </div>
</div>
```

---

### Step 5: Update Save Logic

When user saves new entity in middle panel:

```typescript
// In focal-entity.component.ts
saveEntity(): void {
  // ... existing save logic ...
  
  // After successful save and fetch:
  this.entityAdded.emit(confirmedRow);
  
  // Mark as "auto-confirmed" so it appears in right panel immediately
  this.isConfirmedForDisplay.update(set => {
    const newSet = new Set(set);
    newSet.add(confirmedRow.name);
    return newSet;
  });
  
  // Trigger parent's right panel to load details
  this.selectedEntityChange.emit(confirmedRow);
}
```

---

## Flow Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                         INITIAL STATE                           │
│  Backend: Empty  |  Left Panel: Has entities  |  Show: Empty   │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│              USER SELECTS FROM LEFT PANEL                        │
│  Entity: Unchecked  |  Middle: Shows entity  |  Right: Empty    │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│           USER CHECKS MIDDLE PANEL CHECKBOX                      │
│  Entity: Checked  |  Right: Show details  |  Hide: Empty state  │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│         USER SAVES ENTITY (Add & Save button)                   │
│  Backend: Persisted  |  Details: Auto-confirmed  |  Save: Done  │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│              AFTER PAGE REFRESH                                  │
│  Backend: Has entity  |  Middle: Shows saved  |  Empty: Hidden   │
└─────────────────────────────────────────────────────────────────┘
```

---

## Key Implementation Notes

1. **Empty State Trigger**: Show ONLY when:
   - Backend has NO confirmed data (`identityType` and `identity` are empty)
   - AND no entities are selected/checked in current tab

2. **Separation of Concerns**:
   - Left panel: Buckets entities (initial selection)
   - Middle panel: Shows selected entities with edit capability
   - Right panel: Shows details ONLY for confirmed (checked) entities

3. **Persistence**:
   - Track `isConfirmedForDisplay` separately from `isSelected`
   - Only fetch details when checkbox is checked
   - Save includes auto-confirmation for immediate display

4. **State Reset**:
   - Clear `isConfirmedForDisplay` when switching tabs
   - Reset on parent entity change
   - Load persisted data on init/refresh

---

## Testing Checklist

- [ ] Empty state shows on initial load with no backend data
- [ ] Selecting entity in left panel shows it in middle (unchecked)
- [ ] Checking middle panel checkbox shows details in right panel
- [ ] Unchecking removes details from right panel
- [ ] Saving new entity auto-confirms it (checked + shows details)
- [ ] After refresh, saved entity appears without empty state
- [ ] Switching tabs clears selections and shows empty state if needed
- [ ] Counter party follows same flow
