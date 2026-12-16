import { Database } from '@config/database.js'
import type { RestaurantTable } from '@models/table.model.js'
import { normalizeTableStatus } from '@models/table.model.js'

interface TableRow {
    id: string
    restaurantId: string
    number: number
    description: string | null
    capacity: number
    status: string
    createdAt: string
    updatedAt: string
}

export interface TableRepository {
    findById(id: string): Promise<RestaurantTable | null>
    findByRestaurantId(restaurantId: string): Promise<RestaurantTable[]>
    findByRestaurantIdAndNumber(restaurantId: string, number: number): Promise<RestaurantTable | null>
    findAvailableByRestaurant(restaurantId: string, people?: number): Promise<RestaurantTable[]>
    save(table: RestaurantTable): Promise<void>
    delete(id: string): Promise<void>
}

export class SqliteTableRepository implements TableRepository {
    constructor(private db: Database) {}

    async findById(id: string): Promise<RestaurantTable | null> {
        const row = await this.db.get<TableRow>(
            'SELECT id, restaurant_id as restaurantId, number, description, capacity, status, created_at as createdAt, updated_at as updatedAt FROM restaurant_tables WHERE id = ?',
            [id],
        )
        if (!row) return null
        return this.mapToTable(row)
    }

    async findByRestaurantId(restaurantId: string): Promise<RestaurantTable[]> {
        const rows = await this.db.all<TableRow>(
            'SELECT id, restaurant_id as restaurantId, number, description, capacity, status, created_at as createdAt, updated_at as updatedAt FROM restaurant_tables WHERE restaurant_id = ? ORDER BY number ASC',
            [restaurantId],
        )
        return rows.map((row) => this.mapToTable(row))
    }

    async findByRestaurantIdAndNumber(restaurantId: string, number: number): Promise<RestaurantTable | null> {
        const row = await this.db.get<TableRow>(
            'SELECT id, restaurant_id as restaurantId, number, description, capacity, status, created_at as createdAt, updated_at as updatedAt FROM restaurant_tables WHERE restaurant_id = ? AND number = ?',
            [restaurantId, number],
        )
        if (!row) return null
        return this.mapToTable(row)
    }

    async findAvailableByRestaurant(restaurantId: string, people?: number): Promise<RestaurantTable[]> {
        const params: (string | number)[] = [restaurantId]
        let sql =
            "SELECT id, restaurant_id as restaurantId, number, description, capacity, status, created_at as createdAt, updated_at as updatedAt FROM restaurant_tables WHERE restaurant_id = ? AND status = 'libre'"
        if (people !== undefined) {
            sql += ' AND capacity >= ?'
            params.push(people)
        }
        sql += ' ORDER BY capacity ASC, number ASC'

        const rows = await this.db.all<TableRow>(sql, params)
        return rows.map((row) => this.mapToTable(row))
    }

    async save(table: RestaurantTable): Promise<void> {
        const existing = await this.db.get<{ id: string }>('SELECT id FROM restaurant_tables WHERE id = ?', [table.id])

        if (existing) {
            await this.db.run(
                'UPDATE restaurant_tables SET number = ?, description = ?, capacity = ?, status = ?, updated_at = ? WHERE id = ?',
                [table.number, table.description, table.capacity, table.status, table.updatedAt, table.id],
            )
        } else {
            await this.db.run(
                'INSERT INTO restaurant_tables (id, restaurant_id, number, description, capacity, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                [
                    table.id,
                    table.restaurantId,
                    table.number,
                    table.description,
                    table.capacity,
                    table.status,
                    table.createdAt,
                    table.updatedAt,
                ],
            )
        }
    }

    async delete(id: string): Promise<void> {
        await this.db.run('DELETE FROM restaurant_tables WHERE id = ?', [id])
    }

    private mapToTable(row: TableRow): RestaurantTable {
        return {
            id: row.id,
            restaurantId: row.restaurantId,
            number: row.number,
            description: row.description,
            capacity: row.capacity,
            status: normalizeTableStatus(row.status),
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
        }
    }
}
