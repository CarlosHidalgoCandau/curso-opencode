import { randomUUID } from 'crypto'
import type { RestaurantTable } from '@models/table.model.js'
import { normalizeTableStatus } from '@models/table.model.js'
import type { TableRepository } from '@repositories/table.repository.js'
import {
    DuplicatedTableNumberError,
    InvalidPeopleCountError,
    InvalidTableCapacityError,
    RestaurantIdRequiredError,
    TableNotAvailableError,
    TableNotFoundError,
    TableNumberRequiredError,
} from '@errors/DomainErrors.js'

export interface CreateTableInput {
    restaurantId: string
    number: number
    description?: string | null | undefined
    capacity: number
    status?: string | undefined
}

export interface UpdateTableInput {
    number: number
    description: string | null
    capacity: number
    status: string
}

export class TableService {
    constructor(private readonly tableRepository: TableRepository) {}

    async create(input: CreateTableInput): Promise<RestaurantTable> {
        const table = this.buildTable({
            id: randomUUID(),
            restaurantId: input.restaurantId,
            number: input.number,
            description: input.description ?? null,
            capacity: input.capacity,
            status: input.status ?? 'libre',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        })

        await this.ensureUniqueNumber(table)
        await this.tableRepository.save(table)
        return table
    }

    async update(restaurantId: string, id: string, input: UpdateTableInput): Promise<RestaurantTable> {
        const existing = await this.findExisting(restaurantId, id)

        const updated = this.buildTable({
            id: existing.id,
            restaurantId: existing.restaurantId,
            number: input.number,
            description: input.description,
            capacity: input.capacity,
            status: input.status,
            createdAt: existing.createdAt,
            updatedAt: new Date().toISOString(),
        })

        await this.ensureUniqueNumber(updated)
        await this.tableRepository.save(updated)
        return updated
    }

    async delete(restaurantId: string, id: string): Promise<void> {
        const existing = await this.findExisting(restaurantId, id)
        await this.tableRepository.delete(existing.id)
    }

    async findById(restaurantId: string, id: string): Promise<RestaurantTable> {
        return this.findExisting(restaurantId, id)
    }

    async findByRestaurantId(restaurantId: string): Promise<RestaurantTable[]> {
        return this.tableRepository.findByRestaurantId(restaurantId)
    }

    async findAvailableByRestaurant(restaurantId: string, people?: number): Promise<RestaurantTable[]> {
        if (people !== undefined && (!Number.isInteger(people) || people <= 0)) {
            throw new InvalidPeopleCountError()
        }
        return this.tableRepository.findAvailableByRestaurant(restaurantId, people)
    }

    async updateStatus(restaurantId: string, id: string, status: string): Promise<RestaurantTable> {
        const existing = await this.findExisting(restaurantId, id)

        const updated: RestaurantTable = {
            ...existing,
            status: normalizeTableStatus(status),
            updatedAt: new Date().toISOString(),
        }

        await this.tableRepository.save(updated)
        return updated
    }

    async occupy(restaurantId: string, id: string): Promise<RestaurantTable> {
        const existing = await this.findExisting(restaurantId, id)
        if (existing.status !== 'libre') {
            throw new TableNotAvailableError()
        }

        const occupied: RestaurantTable = {
            ...existing,
            status: 'ocupada',
            updatedAt: new Date().toISOString(),
        }

        await this.tableRepository.save(occupied)
        return occupied
    }

    private async findExisting(restaurantId: string, id: string): Promise<RestaurantTable> {
        const table = await this.tableRepository.findById(id)
        if (!table || table.restaurantId !== restaurantId) {
            throw new TableNotFoundError()
        }
        return table
    }

    private async ensureUniqueNumber(table: RestaurantTable): Promise<void> {
        const duplicate = await this.tableRepository.findByRestaurantIdAndNumber(table.restaurantId, table.number)
        if (duplicate && duplicate.id !== table.id) {
            throw new DuplicatedTableNumberError()
        }
    }

    private buildTable(props: {
        id: string
        restaurantId: string
        number: number
        description: string | null
        capacity: number
        status: string
        createdAt: string
        updatedAt: string
    }): RestaurantTable {
        if (!props.restaurantId || props.restaurantId.trim() === '') {
            throw new RestaurantIdRequiredError()
        }
        if (!Number.isInteger(props.number) || props.number <= 0) {
            throw new TableNumberRequiredError()
        }
        if (!Number.isInteger(props.capacity) || props.capacity <= 0) {
            throw new InvalidTableCapacityError()
        }

        return {
            id: props.id,
            restaurantId: props.restaurantId,
            number: props.number,
            description: props.description,
            capacity: props.capacity,
            status: normalizeTableStatus(props.status),
            createdAt: props.createdAt,
            updatedAt: props.updatedAt,
        }
    }
}
