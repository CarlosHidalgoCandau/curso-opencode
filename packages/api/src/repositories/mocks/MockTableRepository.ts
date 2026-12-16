import type { TableRepository } from '@repositories/table.repository.js'
import type { RestaurantTable } from '@models/table.model.js'

export class MockTableRepository implements TableRepository {
    private tables: Map<string, RestaurantTable> = new Map()

    async findById(id: string): Promise<RestaurantTable | null> {
        return this.tables.get(id) || null
    }

    async findByRestaurantId(restaurantId: string): Promise<RestaurantTable[]> {
        return Array.from(this.tables.values())
            .filter((t) => t.restaurantId === restaurantId)
            .sort((a, b) => a.number - b.number)
    }

    async findByRestaurantIdAndNumber(restaurantId: string, number: number): Promise<RestaurantTable | null> {
        return Array.from(this.tables.values()).find((t) => t.restaurantId === restaurantId && t.number === number) || null
    }

    async findAvailableByRestaurant(restaurantId: string, people?: number): Promise<RestaurantTable[]> {
        return Array.from(this.tables.values())
            .filter((t) => t.restaurantId === restaurantId && t.status === 'libre')
            .filter((t) => people === undefined || t.capacity >= people)
            .sort((a, b) => a.capacity - b.capacity || a.number - b.number)
    }

    async save(table: RestaurantTable): Promise<void> {
        this.tables.set(table.id, table)
    }

    async delete(id: string): Promise<void> {
        this.tables.delete(id)
    }
}
