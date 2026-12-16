import { describe, it, expect, beforeEach } from 'vitest'
import { TableService } from './table.service.js'
import { normalizeTableStatus } from '@models/table.model.js'
import { MockTableRepository } from '@repositories/mocks/MockTableRepository.js'

describe('normalizeTableStatus', () => {
    it('should accept a valid status', () => {
        expect(normalizeTableStatus('libre')).toBe('libre')
    })

    it('should normalize to lowercase and trim', () => {
        expect(normalizeTableStatus('  OCUPADA ')).toBe('ocupada')
    })

    it('should throw InvalidTableStatusError for invalid status', () => {
        expect(() => normalizeTableStatus('cerrada')).toThrow('Invalid table status')
    })

    it('should throw InvalidTableStatusError for empty status', () => {
        expect(() => normalizeTableStatus('')).toThrow('Invalid table status')
    })
})

describe('TableService', () => {
    let repo: MockTableRepository
    let service: TableService

    const validInput = {
        restaurantId: 'r1',
        number: 1,
        description: 'Ventana',
        capacity: 4,
    }

    beforeEach(() => {
        repo = new MockTableRepository()
        service = new TableService(repo)
    })

    describe('create', () => {
        it('should create and save a table with default status libre', async () => {
            const result = await service.create(validInput)

            expect(result.id).toBeDefined()
            expect(result.restaurantId).toBe('r1')
            expect(result.number).toBe(1)
            expect(result.description).toBe('Ventana')
            expect(result.capacity).toBe(4)
            expect(result.status).toBe('libre')
            expect(await repo.findById(result.id)).not.toBeNull()
        })

        it('should store null description when not provided', async () => {
            const result = await service.create({
                ...validInput,
                description: undefined,
            })
            expect(result.description).toBeNull()
        })

        it('should accept an explicit status normalized', async () => {
            const result = await service.create({
                ...validInput,
                status: ' RESERVADA ',
            })
            expect(result.status).toBe('reservada')
        })

        it('should throw TableNumberRequiredError for invalid number', async () => {
            await expect(service.create({ ...validInput, number: 0 })).rejects.toThrow('Table number is required')
            await expect(service.create({ ...validInput, number: 1.5 })).rejects.toThrow('Table number is required')
        })

        it('should throw InvalidTableCapacityError for invalid capacity', async () => {
            await expect(service.create({ ...validInput, capacity: 0 })).rejects.toThrow('Table capacity must be a positive integer')
            await expect(service.create({ ...validInput, capacity: 2.5 })).rejects.toThrow('Table capacity must be a positive integer')
        })

        it('should throw InvalidTableStatusError for invalid status', async () => {
            await expect(service.create({ ...validInput, status: 'rota' })).rejects.toThrow('Invalid table status')
        })

        it('should throw DuplicatedTableNumberError within the same restaurant', async () => {
            await service.create(validInput)
            await expect(service.create({ ...validInput, description: 'Otra' })).rejects.toThrow(
                'Table number already exists in this restaurant',
            )
        })

        it('should allow the same number in another restaurant', async () => {
            await service.create(validInput)
            const other = await service.create({ ...validInput, restaurantId: 'r2' })
            expect(other.restaurantId).toBe('r2')
        })
    })

    describe('update', () => {
        it('should update an existing table', async () => {
            const created = await service.create(validInput)

            const updated = await service.update('r1', created.id, {
                number: 2,
                description: 'Terraza',
                capacity: 6,
                status: 'ocupada',
            })

            expect(updated.number).toBe(2)
            expect(updated.description).toBe('Terraza')
            expect(updated.capacity).toBe(6)
            expect(updated.status).toBe('ocupada')
        })

        it('should reject duplicate number in another table of the same restaurant', async () => {
            await service.create(validInput)
            const second = await service.create({ ...validInput, number: 2 })

            await expect(
                service.update('r1', second.id, {
                    number: 1,
                    description: null,
                    capacity: 4,
                    status: 'libre',
                }),
            ).rejects.toThrow('Table number already exists in this restaurant')
        })

        it('should throw TableNotFoundError for non-existent table', async () => {
            await expect(
                service.update('r1', 'missing', {
                    number: 2,
                    description: null,
                    capacity: 4,
                    status: 'libre',
                }),
            ).rejects.toThrow('Table not found')
        })

        it('should throw TableNotFoundError when table belongs to another restaurant', async () => {
            const created = await service.create(validInput)

            await expect(
                service.update('r2', created.id, {
                    number: 2,
                    description: null,
                    capacity: 4,
                    status: 'libre',
                }),
            ).rejects.toThrow('Table not found')
        })
    })

    describe('delete', () => {
        it('should delete an existing table', async () => {
            const created = await service.create(validInput)

            await service.delete('r1', created.id)

            expect(await repo.findById(created.id)).toBeNull()
        })

        it('should throw TableNotFoundError for non-existent table', async () => {
            await expect(service.delete('r1', 'missing')).rejects.toThrow('Table not found')
        })

        it('should throw TableNotFoundError for table of another restaurant', async () => {
            const created = await service.create(validInput)
            await expect(service.delete('r2', created.id)).rejects.toThrow('Table not found')
        })
    })

    describe('findById and findByRestaurantId', () => {
        it('should find a table by restaurant and id', async () => {
            const created = await service.create(validInput)
            const found = await service.findById('r1', created.id)
            expect(found.number).toBe(1)
        })

        it('should throw TableNotFoundError when finding a table of another restaurant', async () => {
            const created = await service.create(validInput)
            await expect(service.findById('r2', created.id)).rejects.toThrow('Table not found')
        })

        it('should list tables by restaurant', async () => {
            await service.create(validInput)
            await service.create({ ...validInput, number: 2 })
            await service.create({ ...validInput, restaurantId: 'r2' })

            const tables = await service.findByRestaurantId('r1')
            expect(tables).toHaveLength(2)
            expect(tables.every((t) => t.restaurantId === 'r1')).toBe(true)
        })
    })

    describe('updateStatus', () => {
        it('should change only the status', async () => {
            const created = await service.create(validInput)

            const updated = await service.updateStatus('r1', created.id, 'OCUPADA')

            expect(updated.status).toBe('ocupada')
            expect(updated.number).toBe(1)
            expect(updated.capacity).toBe(4)
        })

        it('should throw InvalidTableStatusError for invalid status', async () => {
            const created = await service.create(validInput)
            await expect(service.updateStatus('r1', created.id, 'rota')).rejects.toThrow('Invalid table status')
        })

        it('should throw TableNotFoundError for table of another restaurant', async () => {
            const created = await service.create(validInput)
            await expect(service.updateStatus('r2', created.id, 'libre')).rejects.toThrow('Table not found')
        })
    })

    describe('occupy', () => {
        it('should occupy a free table', async () => {
            const created = await service.create(validInput)

            const occupied = await service.occupy('r1', created.id)

            expect(occupied.status).toBe('ocupada')
        })

        it('should throw TableNotAvailableError when table is not free', async () => {
            const created = await service.create({
                ...validInput,
                status: 'reservada',
            })

            await expect(service.occupy('r1', created.id)).rejects.toThrow('Table is not available')
        })

        it('should throw TableNotFoundError when table does not belong to the restaurant', async () => {
            const created = await service.create(validInput)
            await expect(service.occupy('r2', created.id)).rejects.toThrow('Table not found')
        })
    })

    describe('findAvailableByRestaurant', () => {
        beforeEach(async () => {
            await service.create({
                ...validInput,
                number: 4,
                capacity: 4,
                status: 'libre',
            })
            await service.create({
                ...validInput,
                number: 2,
                capacity: 2,
                status: 'libre',
            })
            await service.create({
                ...validInput,
                number: 3,
                capacity: 6,
                status: 'libre',
            })
            await service.create({
                ...validInput,
                number: 1,
                capacity: 4,
                status: 'ocupada',
            })
        })

        it('should return only free tables ordered by capacity and number', async () => {
            const tables = await service.findAvailableByRestaurant('r1')

            expect(tables.map((t) => t.number)).toEqual([2, 4, 3])
            expect(tables.every((t) => t.status === 'libre')).toBe(true)
        })

        it('should filter by capacity when people is provided', async () => {
            const tables = await service.findAvailableByRestaurant('r1', 4)

            expect(tables.map((t) => t.number)).toEqual([4, 3])
        })

        it('should throw InvalidPeopleCountError for invalid people values', async () => {
            await expect(service.findAvailableByRestaurant('r1', 0)).rejects.toThrow('People count must be a positive integer')
            await expect(service.findAvailableByRestaurant('r1', 1.5)).rejects.toThrow('People count must be a positive integer')
            await expect(service.findAvailableByRestaurant('r1', Number.NaN)).rejects.toThrow('People count must be a positive integer')
        })
    })
})
