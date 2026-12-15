import { Component, DestroyRef, ElementRef, inject, OnInit, signal, viewChild } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { FormsModule } from '@angular/forms'
import { ActivatedRoute, Router, RouterLink } from '@angular/router'
import { LucideAngularModule } from 'lucide-angular'
import { firstValueFrom } from 'rxjs'
import { DishStore } from '../../store/dish.store'
import { DishService } from '../../services/dish.service'
import { IngredientStore } from '../../../ingredients/store/ingredient.store'
import type { CreateDishDto, DishCategory } from '../../models/dish.model'

@Component({
  selector: 'app-dish-form',
  standalone: true,
  imports: [FormsModule, RouterLink, LucideAngularModule],
  templateUrl: './dish-form.component.html',
  styleUrl: './dish-form.component.css'
})
export class DishFormComponent implements OnInit {
  private readonly store = inject(DishStore)
  private readonly service = inject(DishService)
  readonly ingredientStore = inject(IngredientStore)
  private readonly route = inject(ActivatedRoute)
  private readonly router = inject(Router)
  private readonly destroyRef = inject(DestroyRef)

  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput')
  private readonly priceInput = viewChild<ElementRef<HTMLInputElement>>('priceInput')
  private readonly ingredientSelect = viewChild<ElementRef<HTMLSelectElement>>('ingredientSelect')
  private readonly ingredientQty = viewChild<ElementRef<HTMLInputElement>>('ingredientQty')
  private readonly errorSummary = viewChild<ElementRef<HTMLElement>>('errorSummary')

  isEditing = false
  dishId: string | null = null
  restaurantId: string = ''
  loading = signal(false)
  error = signal<string | null>(null)
  nameError = signal<string | null>(null)
  priceError = signal<string | null>(null)
  ingredientError = signal<string | null>(null)
  statusMessage = signal('')

  categories: DishCategory[] = ['entrante', 'principal', 'postre', 'bebida']

  form: CreateDishDto = {
    name: '',
    description: null,
    price: 0,
    category: 'principal',
    available: true,
    ingredients: []
  }

  newIngredientId = ''
  newIngredientQty = 1

  get pageTitle(): string {
    return this.isEditing ? 'Editar plato' : 'Nuevo plato'
  }

  get listUrl(): string {
    return `/restaurants/${this.restaurantId}/dishes`
  }

  getCategoryLabel(category: string): string {
    const labels: Record<string, string> = {
      'entrante': 'Entrante',
      'principal': 'Principal',
      'postre': 'Postre',
      'bebida': 'Bebida'
    }
    return labels[category] ?? category
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id')
    if (id) {
      this.isEditing = true
      this.dishId = id
    }

    this.route.parent?.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(params => {
        const restaurantId = params.get('restaurantId') ?? ''
        if (!restaurantId) return
        this.restaurantId = restaurantId
        this.ingredientStore.loadByRestaurant(restaurantId)
        if (this.isEditing && this.dishId) {
          this.loadDish()
        }
      })
  }

  private async loadDish(): Promise<void> {
    this.loading.set(true)
    try {
      const dish = await firstValueFrom(this.service.getById(this.restaurantId, this.dishId!))
      this.form = {
        name: dish.name,
        description: dish.description,
        price: dish.price,
        category: dish.category,
        available: dish.available,
        ingredients: [...dish.ingredients]
      }
    } catch {
      this.error.set('No se pudo cargar el plato.')
    } finally {
      this.loading.set(false)
    }
  }

  addIngredient(): void {
    if (!this.newIngredientId) {
      this.ingredientError.set('Selecciona un ingrediente para añadir.')
      this.ingredientSelect()?.nativeElement.focus()
      return
    }

    const quantity = Number(this.newIngredientQty)
    if (!Number.isFinite(quantity) || quantity <= 0) {
      this.ingredientError.set('La cantidad debe ser un número mayor que 0.')
      this.ingredientQty()?.nativeElement.focus()
      return
    }

    const exists = this.form.ingredients.find(i => i.ingredientId === this.newIngredientId)
    if (exists) {
      this.ingredientError.set('Ese ingrediente ya está añadido al plato.')
      this.ingredientSelect()?.nativeElement.focus()
      return
    }

    const ingredientName = this.getIngredientName(this.newIngredientId)
    this.form.ingredients = [
      ...this.form.ingredients,
      { ingredientId: this.newIngredientId, quantity }
    ]
    this.newIngredientId = ''
    this.newIngredientQty = 1
    this.ingredientError.set(null)
    this.statusMessage.set(`Ingrediente añadido: ${ingredientName}`)
  }

  removeIngredient(ingredientId: string): void {
    const ingredientName = this.getIngredientName(ingredientId)
    this.form.ingredients = this.form.ingredients.filter(i => i.ingredientId !== ingredientId)
    this.ingredientError.set(null)
    this.statusMessage.set(`Ingrediente eliminado: ${ingredientName}`)
    setTimeout(() => this.ingredientSelect()?.nativeElement.focus(), 0)
  }

  getIngredientName(ingredientId: string): string {
    const ingredient = this.ingredientStore.ingredients().find(i => i.id === ingredientId)
    return ingredient ? `${ingredient.name} (${ingredient.unit})` : ingredientId
  }

  async onSubmit(): Promise<void> {
    this.error.set(null)

    const name = (this.form.name ?? '').trim()
    const price = Number(this.form.price)
    const nameError = name ? null : 'El nombre del plato es obligatorio.'
    const priceError = Number.isFinite(price) && price > 0
      ? null
      : 'El precio debe ser un número mayor que 0.'

    this.nameError.set(nameError)
    this.priceError.set(priceError)

    if (nameError || priceError) {
      setTimeout(() => {
        if (this.nameError()) {
          this.nameInput()?.nativeElement.focus()
        } else {
          this.priceInput()?.nativeElement.focus()
        }
      }, 0)
      return
    }

    this.form.name = name
    this.form.price = price
    this.loading.set(true)
    try {
      if (this.isEditing && this.dishId) {
        await this.store.update(this.restaurantId, this.dishId, this.form)
      } else {
        await this.store.create(this.restaurantId, this.form)
      }
      this.router.navigate(['/restaurants', this.restaurantId, 'dishes'])
    } catch (err: any) {
      this.error.set(err?.error?.message ?? 'Error al guardar el plato.')
      setTimeout(() => this.errorSummary()?.nativeElement.focus(), 0)
    } finally {
      this.loading.set(false)
    }
  }
}
