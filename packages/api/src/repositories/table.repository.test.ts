import { SqliteTableRepository } from './table.repository.js'
import { Database } from '@config/database.js'
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import type { RestaurantTable } from '@models/table.model.js'

describe('SqliteTableRepository (Integration)', () => {
    let db: Database
    let repo: SqliteTableRepository

    const now = new Date().toISOString()

    const makeTable = (overrides: Partial<RestaurantTable> & Pick<RestaurantTable, 'id' | 'restaurantId' | 'number'>): RestaurantTable => ({
        description: null,
        capacity: 4,
        status: 'libre',
        createdAt: now,
        updatedAt: now,
        ...overrides,
    })

    beforeAll(async () => {
        process.env.NODE_ENV = 'test'
        db = new Database()
        await db.initialize()
        repo = new SqliteTableRepository(db)

        const insertRestaurant = async (id: string, name: string) => {
            await db.run(
                'INSERT INTO restaurants (id, name, address, email, phone, owner_first_name, owner_last_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [id, name, 'Calle Mayor 10', `${id}@resttek.com`, '912345678', 'Carlos', 'García', now, now],
            )
        }

        await insertRestaurant('r1', 'El Gourmet')
        await insertRestaurant('r2', 'Pizzería Napoli')
    })

    afterAll(async () => {
        await db.close()
    })

    it('should save and find a table by id', async () => {
        const table = makeTable({
            id: 't1',
            restaurantId: 'r1',
            number: 1,
            description: 'Ventana',
            capacity: 4,
        })

        await repo.save(table)

        const found = await repo.findById('t1')
        expect(found).not.toBeNull()
        expect(found?.restaurantId).toBe('r1')
        expect(found?.number).toBe(1)
        expect(found?.description).toBe('Ventana')
        expect(found?.capacity).toBe(4)
        expect(found?.status).toBe('libre')
    })

    it('should find tables by restaurant id', async () => {
        await repo.save(makeTable({ id: 't2', restaurantId: 'r1', number: 2, capacity: 2 }))
        await repo.save(makeTable({ id: 't3', restaurantId: 'r2', number: 1, capacity: 6 }))

        const results = await repo.findByRestaurantId('r1')
        expect(results.map((t) => t.id).sort()).toEqual(['t1', 't2'])
    })

    it('should find a table by restaurant and number', async () => {
        const found = await repo.findByRestaurantIdAndNumber('r1', 1)
        expect(found?.id).toBe('t1')

        const missing = await repo.findByRestaurantIdAndNumber('r2', 99)
        expect(missing).toBeNull()
    })

    it('should find available tables filtered by capacity and ordered', async () => {
        await repo.save(
            makeTable({
                id: 't4',
                restaurantId: 'r1',
                number: 4,
                capacity: 4,
                status: 'libre',
            }),
        )
        await repo.save(
            makeTable({
                id: 't5',
                restaurantId: 'r1',
                number: 3,
                capacity: 6,
                status: 'libre',
            }),
        )
        await repo.save(
            makeTable({
                id: 't6',
                restaurantId: 'r1',
                number: 5,
                capacity: 8,
                status: 'ocupada',
            }),
        )

        const allFree = await repo.findAvailableByRestaurant('r1')
        expect(allFree.map((t) => t.number)).toEqual([2, 1, 4, 3])

        const forFour = await repo.findAvailableByRestaurant('r1', 4)
        expect(forFour.map((t) => t.number)).toEqual([1, 4, 3])
    })

    it('should update an existing table', async () => {
        const updated = makeTable({
            id: 't1',
            restaurantId: 'r1',
            number: 10,
            description: 'Terraza',
            capacity: 6,
            status: 'ocupada',
            updatedAt: new Date(Date.now() + 1000).toISOString(),
        })
        await repo.save(updated)

        const found = await repo.findById('t1')
        expect(found?.number).toBe(10)
        expect(found?.description).toBe('Terraza')
        expect(found?.capacity).toBe(6)
        expect(found?.status).toBe('ocupada')
    })

    it('should enforce unique number per restaurant', async () => {
        await expect(repo.save(makeTable({ id: 't7', restaurantId: 'r1', number: 2, capacity: 4 }))).rejects.toThrow()
    })

    it('should allow the same number in different restaurants', async () => {
        await repo.save(makeTable({ id: 't8', restaurantId: 'r2', number: 2, capacity: 4 }))
        const found = await repo.findById('t8')
        expect(found?.restaurantId).toBe('r2')
    })

    it('should delete a table', async () => {
        await repo.delete('t8')
        const found = await repo.findById('t8')
        expect(found).toBeNull()
    })
})
