import { randomUUID } from 'crypto'
import { dbConfig } from '@config/database.js'
import { BcryptAuthService } from '@employee/infrastructure/BcryptAuthService.js'
import { SqliteEmployeeRepository } from '@employee/infrastructure/SqliteEmployeeRepository.js'
import { Employee } from '@employee/domain/Employee.js'

const now = new Date().toISOString()

const ensureIngredient = async (restaurantId: string, name: string, unit: string, currentStock: number): Promise<string> => {
    const existing = await dbConfig.get<{ id: string }>(
        'SELECT id FROM ingredients WHERE restaurant_id = ? AND name = ?',
        [restaurantId, name]
    )
    if (existing) return existing.id

    const id = randomUUID()
    await dbConfig.run(`
        INSERT INTO ingredients (id, name, unit, current_stock, restaurant_id, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [id, name, unit, currentStock, restaurantId, now, now])
    return id
}

const ensureDish = async (restaurantId: string, name: string, description: string, price: number, category: string): Promise<string> => {
    const existing = await dbConfig.get<{ id: string }>(
        'SELECT id FROM dishes WHERE restaurant_id = ? AND name = ?',
        [restaurantId, name]
    )
    if (existing) return existing.id

    const id = randomUUID()
    await dbConfig.run(`
        INSERT INTO dishes (id, name, description, price, category, restaurant_id, available, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [id, name, description, price, category, restaurantId, 1, now, now])
    return id
}

const ensureDishIngredient = async (dishId: string, ingredientId: string, quantity: number): Promise<void> => {
    await dbConfig.run(
        `INSERT OR IGNORE INTO dish_ingredients (dish_id, ingredient_id, quantity) VALUES (?, ?, ?)`,
        [dishId, ingredientId, quantity]
    )
}

const ensureTable = async (restaurantId: string, number: number, description: string, capacity: number, status: string): Promise<string> => {
    const existing = await dbConfig.get<{ id: string }>(
        'SELECT id FROM restaurant_tables WHERE restaurant_id = ? AND number = ?',
        [restaurantId, number]
    )
    if (existing) return existing.id

    const id = randomUUID()
    await dbConfig.run(
        `INSERT INTO restaurant_tables (id, restaurant_id, number, description, capacity, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, restaurantId, number, description, capacity, status, now, now]
    )
    return id
}

const seed = async () => {
    try {
        await dbConfig.initialize()
        console.log('Database initialized.')

        const authService = new BcryptAuthService()
        const employeeRepo = new SqliteEmployeeRepository(dbConfig)

        const admin = await employeeRepo.findByEmail('admin@resttek.com')
        if (!admin) {
            const adminEmployee = Employee.create({
                id: randomUUID(),
                firstName: 'Admin',
                lastName: 'RestTek',
                email: 'admin@resttek.com',
                passwordHash: await authService.hashPassword('admin@resttek.com'),
                role: 'admin',
                restaurantId: null
            })
            await employeeRepo.save(adminEmployee)
            console.log('Admin created: admin@resttek.com / admin@resttek.com')
        } else {
            console.log('Admin already exists.')
        }

        const employees = [
            { firstName: 'Juan', lastName: 'García', email: 'cocinero1@resttek.com', role: 'cocinero', restaurantId: 'rest-1' },
            { firstName: 'María', lastName: 'López', email: 'camarero1@resttek.com', role: 'camarero', restaurantId: 'rest-1' },
            { firstName: 'Pedro', lastName: 'Martínez', email: 'camarero2@resttek.com', role: 'camarero', restaurantId: 'rest-1' },
            { firstName: 'Roberto', lastName: 'Díaz', email: 'gerente1@resttek.com', role: 'manager', restaurantId: 'rest-1' },
            { firstName: 'Carlos', lastName: 'Sánchez', email: 'cocinero2@resttek.com', role: 'cocinero', restaurantId: 'rest-2' },
            { firstName: 'Ana', lastName: 'Fernández', email: 'camarero3@resttek.com', role: 'camarero', restaurantId: 'rest-2' },
            { firstName: 'Sofia', lastName: 'Rossi', email: 'gerente2@resttek.com', role: 'manager', restaurantId: 'rest-2' },
            { firstName: 'Laura', lastName: 'Gómez', email: 'cliente1@resttek.com', role: 'cliente', restaurantId: null },
            { firstName: 'Pablo', lastName: 'Ruiz', email: 'cliente2@resttek.com', role: 'cliente', restaurantId: null },
        ]

        for (const emp of employees) {
            if (!await employeeRepo.findByEmail(emp.email)) {
                const employee = Employee.create({
                    id: randomUUID(),
                    firstName: emp.firstName,
                    lastName: emp.lastName,
                    email: emp.email,
                    passwordHash: await authService.hashPassword(emp.email),
                    role: emp.role,
                    restaurantId: emp.restaurantId
                })
                await employeeRepo.save(employee)
                console.log(`${emp.role} created: ${emp.email} / ${emp.email}`)
            } else {
                console.log(`${emp.role} already exists: ${emp.email}`)
            }
        }

        await dbConfig.run(`
            INSERT OR IGNORE INTO restaurants (id, name, address, email, phone, owner_first_name, owner_last_name, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, ['rest-1', 'Restaurante El Gourmet', 'Calle Mayor 10, Madrid', 'info@gourmet.com', '912345678', 'Carlos', 'García', new Date().toISOString(), new Date().toISOString()])

        await dbConfig.run(`
            INSERT OR IGNORE INTO restaurants (id, name, address, email, phone, owner_first_name, owner_last_name, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, ['rest-2', 'Pizzería Napoli', 'Avenida del Sol 25, Barcelona', 'info@napoli.com', '934567890', 'Marco', 'Rossi', new Date().toISOString(), new Date().toISOString()])

        console.log('Restaurants created.')

        await ensureTable('rest-1', 1, 'Ventana', 2, 'libre')
        await ensureTable('rest-1', 2, 'Salón', 4, 'libre')
        await ensureTable('rest-1', 3, 'Terraza', 6, 'libre')
        await ensureTable('rest-1', 4, 'Terraza', 4, 'reservada')
        const sampleTableId = await ensureTable('rest-1', 5, 'Salón', 4, 'ocupada')

        await ensureTable('rest-2', 1, 'Barra', 2, 'libre')
        await ensureTable('rest-2', 2, 'Salón', 4, 'libre')
        await ensureTable('rest-2', 3, 'Terraza', 6, 'reservada')

        console.log('Tables created.')

        const ingredientsRest1 = {
            tomate: await ensureIngredient('rest-1', 'Tomate', 'kg', 10),
            queso: await ensureIngredient('rest-1', 'Queso mozzarella', 'kg', 10),
            aceite: await ensureIngredient('rest-1', 'Aceite de oliva', 'L', 10),
            ajo: await ensureIngredient('rest-1', 'Ajo', 'kg', 10),
            albahaca: await ensureIngredient('rest-1', 'Albahaca', 'kg', 10),
        }

        const dish1Id = await ensureDish('rest-1', 'Pizza Margarita', 'Pizza clásica con tomate, mozzarella y albahaca', 12.50, 'principal')
        await ensureDishIngredient(dish1Id, ingredientsRest1.tomate, 0.3)
        await ensureDishIngredient(dish1Id, ingredientsRest1.queso, 0.4)
        await ensureDishIngredient(dish1Id, ingredientsRest1.albahaca, 0.05)

        const dish2Id = await ensureDish('rest-1', 'Ensalada Caprese', 'Ensalada fresca con tomate, mozzarella y albahaca', 9.00, 'entrante')
        await ensureDishIngredient(dish2Id, ingredientsRest1.tomate, 0.4)
        await ensureDishIngredient(dish2Id, ingredientsRest1.queso, 0.3)
        await ensureDishIngredient(dish2Id, ingredientsRest1.albahaca, 0.03)

        const dish3Id = await ensureDish('rest-1', 'Bruschetta', 'Pan tostado con tomate, ajo y aceite de oliva', 7.50, 'entrante')
        await ensureDishIngredient(dish3Id, ingredientsRest1.tomate, 0.2)
        await ensureDishIngredient(dish3Id, ingredientsRest1.aceite, 0.05)
        await ensureDishIngredient(dish3Id, ingredientsRest1.ajo, 0.01)

        const refrescoId = await ensureDish('rest-1', 'Refresco de Cola', 'Bebida refrescante', 2.50, 'bebida')
        const aguaId = await ensureDish('rest-1', 'Agua Mineral', 'Agua mineral natural', 2.00, 'bebida')

        console.log('Restaurant 1 dishes created: 3 dishes + 2 drinks')

        const ingredientsRest2 = {
            harina: await ensureIngredient('rest-2', 'Harina', 'kg', 15),
            levadura: await ensureIngredient('rest-2', 'Levadura', 'kg', 15),
            tomateTriturado: await ensureIngredient('rest-2', 'Tomate triturado', 'kg', 15),
        }

        const dishNapoliId = await ensureDish('rest-2', 'Pizza Napolitana', 'Pizza al estilo napolitano con tomate y mozzarella', 14.00, 'principal')
        await ensureDishIngredient(dishNapoliId, ingredientsRest2.harina, 0.5)
        await ensureDishIngredient(dishNapoliId, ingredientsRest2.levadura, 0.02)
        await ensureDishIngredient(dishNapoliId, ingredientsRest2.tomateTriturado, 0.3)

        await ensureDish('rest-2', 'Limonada Casera', 'Limonada recién hecha', 3.50, 'bebida')

        console.log('Restaurant 2 dishes created: 1 dish + 1 drink')

        const sampleOrderId = 'seed-order-rest-1-table-5'
        await dbConfig.run(`
            INSERT OR IGNORE INTO orders (id, restaurant_id, table_id, client_id, created_at)
            VALUES (?, ?, ?, ?, ?)
        `, [sampleOrderId, 'rest-1', sampleTableId, null, now])

        let orderItemSeq = 0
        const insertOrderItem = async (dishId: string, quantity: number, notes: string | null, status: string): Promise<void> => {
            orderItemSeq += 1
            await dbConfig.run(`
                INSERT OR IGNORE INTO order_items (id, order_id, dish_id, quantity, notes, status)
                VALUES (?, ?, ?, ?, ?, ?)
            `, [`${sampleOrderId}-item-${orderItemSeq}`, sampleOrderId, dishId, quantity, notes, status])
        }

        for (let i = 0; i < 2; i++) {
            await insertOrderItem(dish1Id, 1, null, 'pendiente')
        }

        for (let i = 0; i < 3; i++) {
            await insertOrderItem(dish2Id, 1, 'Sin cebolla', 'pendiente')
        }

        await insertOrderItem(dish3Id, 1, null, 'preparando')
        await insertOrderItem(refrescoId, 1, null, 'pendiente')
        await insertOrderItem(aguaId, 2, null, 'pendiente')

        console.log('Sample orders created')

        console.log('\n=== Seed completado ===')
        console.log('\nEmpleados:')
        console.log('  Admin: admin@resttek.com / admin@resttek.com')
        console.log('  Cocinero: cocinero1@resttek.com / cocinero1@resttek.com')
        console.log('  Camarero: camarero1@resttek.com / camarero1@resttek.com')
        console.log('  Camarero: camarero2@resttek.com / camarero2@resttek.com')
        console.log('  Gerente: gerente1@resttek.com / gerente1@resttek.com')
        console.log('  Cocinero: cocinero2@resttek.com / cocinero2@resttek.com')
        console.log('  Camarero: camarero3@resttek.com / camarero3@resttek.com')
        console.log('  Gerente: gerente2@resttek.com / gerente2@resttek.com')
        console.log('\nClientes:')
        console.log('  cliente1@resttek.com / cliente1@resttek.com')
        console.log('  cliente2@resttek.com / cliente2@resttek.com')

        await dbConfig.close()
    } catch (error) {
        console.error('Seed failed:', error)
        process.exit(1)
    }
}

seed()
