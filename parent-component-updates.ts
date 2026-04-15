// ============================================================================
// KEY ADDITIONS TO alert-entity-disambiguation.component.ts
// ============================================================================

// Add these imports at the top
import { signal, computed } from '@angular/core';
import { EntityDisambiguationEmptyStateComponent } from './entity-disambiguation-empty-state/entity-disambiguation-empty-state.component';

// Add EntityDisambiguationEmptyStateComponent to the imports array in @Component decorator:
// imports: [
//   CommonModule,
//   FormsModule,
//   EntityDisambiguationFocalEntityComponent,
//   EntityDisambiguationCounterPartyComponent,
//   EntityDisambiguationEmptyStateComponent  // ADD THIS
// ]

// ============================================================================
// ADD THESE NEW SIGNALS AND COMPUTED PROPERTIES TO THE COMPONENT CLASS
// ============================================================================

export class AlertEntityDisambiguationComponent implements OnInit, OnDestroy {
  // ... existing code ...

  // NEW: Track persisted data status
  private hasPersistedFocalData = signal(false);
  private hasPersistedCounterData = signal(false);

  // NEW: Computed - determine if focal empty state should show
  showFocalEmptyState = computed(() => {
    const selectedData = this.focalEntityData[this.selectedDataKey];
    
    // Show empty state if:
    // 1. We're on focal tab
    // 2. No focal entities have been confirmed (checked in middle panel)
    // 3. No persisted data from backend
    const hasPersisted = selectedData?.focalEntities?.some(e => 
      e.identityType && e.identityType.trim() !== ''
    ) ?? false;
    
    return this.activeTab === 'focal' && 
           this.selectedFocalEntities.length === 0 &&
           !hasPersisted;
  });

  // NEW: Computed - determine if counter empty state should show
  showCounterEmptyState = computed(() => {
    const selectedData = this.counterPartyData[this.selectedDataKey];
    
    // Show empty state if:
    // 1. We're on counter party tab
    // 2. No counter parties have been confirmed
    // 3. No persisted data from backend
    const hasPersisted = selectedData?.counterParties?.some(cp =>
      cp.identityType && cp.identityType.trim() !== ''
    ) ?? false;
    
    return this.activeTab === 'counter' && 
           this.selectedCounterParties.length === 0 &&
           !hasPersisted;
  });

  // ============================================================================
  // UPDATED: selectFocalEntity - Don't fetch details immediately
  // ============================================================================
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

    // CHANGED: Don't fetch party details here
    // Details will be fetched only when the middle panel checkbox is checked
    // This allows the entity to appear in the middle panel first without
    // immediately showing in the right panel
  }

  // ============================================================================
  // UPDATED: selectCounterParty - Don't fetch details immediately
  // ============================================================================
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

    // CHANGED: Don't fetch party details here
  }

  // ============================================================================
  // NEW: Handle confirmation from middle panel (checkbox in child component)
  // ============================================================================
  onFocalEntityConfirmed(entity: FocalEntity): void {
    // When middle panel checkbox is checked, NOW fetch the details
    if (entity && !this.selectedFocalEntities.some(e => e.name === entity.name)) {
      this.selectedFocalEntities.push(entity);
    }
    
    this.fetchPartyDetails([entity], 'focalparty');
  }

  // ============================================================================
  // NEW: Handle confirmation from middle panel for counter parties
  // ============================================================================
  onCounterPartyConfirmed(entity: CounterParty): void {
    if (entity && !this.selectedCounterParties.some(e => e.peId === entity.peId)) {
      this.selectedCounterParties.push(entity);
    }
    
    this.fetchPartyDetails([entity], 'counterparty');
  }

  // ============================================================================
  // UPDATED: onFocalEntitySelected - Now called when checkbox is checked in middle panel
  // ============================================================================
  onFocalEntitySelected(entity: FocalEntity | null): void {
    if (entity) {
      entity.isSelected = true;
      
      if (!this.selectedFocalEntities.some(e => e.name === entity.name)) {
        this.selectedFocalEntities.push(entity);
      }

      // Fetch details when selected from middle panel
      this.fetchPartyDetails(this.selectedFocalEntities, 'focalparty');
    } else {
      this.selectedFocalEntities = [];
      this.focalPartyDetails = [];
    }
  }

  // ============================================================================
  // UPDATED: onCounterPartySelected - Now called when checkbox is checked in middle panel
  // ============================================================================
  onCounterPartySelected(entity: CounterParty | null): void {
    if (entity) {
      entity.isSelected = true;
      
      if (!this.selectedCounterParties.some(e => e.peId === entity.peId)) {
        this.selectedCounterParties.push(entity);
      }

      // Fetch details when selected from middle panel
      this.fetchPartyDetails(this.selectedCounterParties, 'counterparty');
    } else {
      this.selectedCounterParties = [];
      this.counterPartyDetails = [];
    }
  }

  // ============================================================================
  // NEW: Update persisted data flags after loading from backend
  // ============================================================================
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

  // ============================================================================
  // UPDATED: In loadSamplingData() - Call updatePersistedDataFlags after mapping
  // ============================================================================
  private loadSamplingData(): void {
    this.samplingService.fetchSamplingData()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (samplingItems: SamplingDisplayItem[]) => {
          this.mapToEntityModels(samplingItems);
          
          const keys = Object.keys(this.focalEntityData);
          if (keys.length > 0) {
            this.selectedDataKey = keys[0];
            this.selectedParentKey = keys[0];
          }

          this.loadDefaultFocalEntity();
          this.storeOriginalValues();
          
          // NEW: Update persisted data flags
          this.updatePersistedDataFlags();
        },

        error: (err: Error) => {
          console.warn('[EntityDisambiguation] Sampling API failed', err.message);
          this.focalEntityData = {};
          this.counterPartyData = {};
          this.buildParentOptions();
          this.buildCounterParentOptions();
          this.loadDefaultFocalEntity();
          this.storeOriginalValues();
          
          // NEW: Update persisted data flags
          this.updatePersistedDataFlags();
        }
      });
  }

  // ============================================================================
  // UPDATED: setActiveTab - Reset selections on tab switch
  // ============================================================================
  setActiveTab(tab: 'focal' | 'counter'): void {
    this.activeTab = tab;

    if (tab === 'focal') {
      // Check if we have persisted data or selections
      if (this.selectedFocalEntities.length > 0) {
        this.fetchPartyDetails(this.selectedFocalEntities, 'focalparty');
      } else {
        // Don't auto-load focal entity - let user select manually
        // This prevents the empty state from being hidden prematurely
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
}

// ============================================================================
// UPDATED TEMPLATE SECTION (In HTML)
// ============================================================================
// Replace the middle panel section with:

/*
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
*/
