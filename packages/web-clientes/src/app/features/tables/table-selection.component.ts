import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TableService } from '../../core/services/table.service';
import { CartStore } from '../../core/store/cart.store';
import { RestaurantTable } from '../../core/models/table.model';

@Component({
  selector: 'app-table-selection',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="container">
      <div class="page-header">
        <a routerLink="/restaurants" class="back-link">← Volver a restaurantes</a>
        <h1>Elige tu mesa</h1>
        <p>Indica cuántas personas sois y selecciona una mesa libre.</p>
      </div>

      @if (error()) {
        <div class="alert-error">{{ error() }}</div>
      }

      <div class="card people-form">
        <form (submit)="search(peopleInput.value, $event)">
          <label for="people">Número de personas</label>
          <div class="people-controls">
            <input
              id="people"
              #peopleInput
              class="form-control"
              type="number"
              min="1"
              step="1"
              placeholder="Ej. 4"
              [value]="searchedPeople() ?? ''"
            />
            <button class="btn btn-primary" type="submit" [disabled]="loading()">
              Buscar mesas
            </button>
          </div>
        </form>
      </div>

      @if (loading()) {
        <div class="spinner"></div>
      } @else if (searchedPeople() !== null) {
        @if (tables().length === 0) {
          <div class="empty-state card">
            <p>No hay mesas libres para {{ searchedPeople() }} personas.</p>
            <button
              class="btn btn-primary"
              type="button"
              style="margin-top: 16px;"
              (click)="retry()"
            >
              Volver a buscar
            </button>
          </div>
        } @else {
          <h2 class="section-title">Mesas disponibles</h2>
          <div class="tables-grid">
            @for (table of tables(); track table.id) {
              <button
                type="button"
                class="table-card card"
                [class.selected]="selectedTableId() === table.id"
                (click)="select(table.id)"
              >
                <strong class="table-number">Mesa {{ table.number }}</strong>
                @if (table.description) {
                  <span class="table-description">{{ table.description }}</span>
                }
                <span class="table-capacity">Hasta {{ table.capacity }} personas</span>
              </button>
            }
          </div>
          <div class="actions">
            <button
              class="btn btn-primary"
              type="button"
              [disabled]="!selectedTableId() || occupying()"
              (click)="continueWithTable()"
            >
              @if (occupying()) {
                Ocupando mesa...
              } @else {
                Continuar
              }
            </button>
          </div>
        }
      }
    </div>
  `,
  styles: [
    `
      .container {
        max-width: 900px;
        margin: 0 auto;
      }
      .back-link {
        font-size: 13px;
        color: var(--text-muted);
        margin-bottom: 8px;
        display: inline-block;
      }
      .people-form {
        padding: 20px;
        margin-bottom: 24px;
      }
      .people-form label {
        display: block;
        font-size: 14px;
        color: var(--text-secondary);
        margin-bottom: 8px;
      }
      .people-controls {
        display: flex;
        gap: 12px;
      }
      .people-controls .form-control {
        max-width: 160px;
      }
      .section-title {
        font-size: 18px;
        font-weight: 600;
        color: var(--text-secondary);
        margin-bottom: 16px;
      }
      .tables-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
        gap: 16px;
        margin-bottom: 24px;
      }
      .table-card {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 6px;
        padding: 16px 20px;
        text-align: left;
        cursor: pointer;
        transition: all var(--transition);
      }
      .table-card:hover {
        border-color: var(--green-medium);
      }
      .table-card.selected {
        border-color: var(--green-light);
        box-shadow: 0 0 0 2px var(--green-glow);
      }
      .table-number {
        font-size: 16px;
        color: var(--text-primary);
      }
      .table-description {
        font-size: 13px;
        color: var(--text-muted);
      }
      .table-capacity {
        font-size: 13px;
        color: var(--green-light);
      }
      .actions {
        display: flex;
        justify-content: flex-end;
      }
    `,
  ],
})
export class TableSelectionComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly tableService = inject(TableService);
  private readonly cartStore = inject(CartStore);

  private readonly restaurantId = this.route.snapshot.paramMap.get('id')!;

  readonly tables = signal<RestaurantTable[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly searchedPeople = signal<number | null>(null);
  readonly selectedTableId = signal<string | null>(null);
  readonly occupying = signal(false);

  search(rawValue: string, event: Event): void {
    event.preventDefault();
    const people = Number(rawValue);

    if (!Number.isInteger(people) || people <= 0) {
      this.error.set('Indica un número de personas válido (entero mayor que 0).');
      return;
    }

    this.loadTables(people);
  }

  retry(): void {
    const people = this.searchedPeople();
    if (people !== null) {
      this.loadTables(people);
    }
  }

  select(tableId: string): void {
    this.selectedTableId.set(tableId);
  }

  continueWithTable(): void {
    const tableId = this.selectedTableId();
    if (!tableId || this.occupying()) return;

    this.occupying.set(true);
    this.error.set(null);

    this.tableService.occupy(this.restaurantId, tableId).subscribe({
      next: (table) => {
        this.occupying.set(false);
        this.cartStore.clear();
        this.cartStore.setTableId(table.id);
        this.router.navigate(['/restaurants', this.restaurantId]);
      },
      error: () => {
        this.occupying.set(false);
        this.error.set('La mesa ya no está disponible. Selecciona otra mesa.');
        const people = this.searchedPeople();
        if (people !== null) {
          this.loadTables(people, true);
        }
      },
    });
  }

  private loadTables(people: number, keepError = false): void {
    this.loading.set(true);
    if (!keepError) {
      this.error.set(null);
    }
    this.selectedTableId.set(null);

    this.tableService.getAvailable(this.restaurantId, people).subscribe({
      next: (tables) => {
        this.tables.set(tables);
        this.searchedPeople.set(people);
        this.loading.set(false);
      },
      error: () => {
        this.tables.set([]);
        this.searchedPeople.set(people);
        if (!keepError) {
          this.error.set('Error al cargar las mesas disponibles');
        }
        this.loading.set(false);
      },
    });
  }
}
