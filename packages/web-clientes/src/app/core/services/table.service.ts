import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '@resttek/web-shared';
import { RestaurantTable } from '../models/table.model';

@Injectable({ providedIn: 'root' })
export class TableService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = inject(API_URL);

  getAvailable(restaurantId: string, people: number): Observable<RestaurantTable[]> {
    return this.http.get<RestaurantTable[]>(
      `${this.apiUrl}/public/restaurants/${restaurantId}/tables`,
      {
        params: { people },
      },
    );
  }

  occupy(restaurantId: string, tableId: string): Observable<RestaurantTable> {
    return this.http.post<RestaurantTable>(
      `${this.apiUrl}/restaurants/${restaurantId}/tables/${tableId}/occupy`,
      {},
    );
  }
}
