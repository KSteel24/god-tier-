import Dexie, { type EntityTable } from 'dexie'

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack'

interface Base { id?: number; demo?: 1 }
export interface StepsDay { day: string; steps: number; source: 'manual' | 'sensor'; demo?: 1 }
export interface Meal extends Base { day: string; ts: number; name: string; kcal: number; protein?: number; carbs?: number; fat?: number; type: MealType }
export interface WaterEntry extends Base { day: string; ts: number; ml: number }
export interface Supplement extends Base { name: string; dose: number; unit: string; times: string[]; days: number[]; note: string; color: string; icon: string; active: boolean; createdAt: number }
export interface Intake extends Base { supplementId: number; day: string; time: string; takenAt: number }
export interface SleepEntry extends Base { day: string; bed: number; wake: number; minutes: number; quality?: number; note?: string }
export interface Workout extends Base { day: string; ts: number; name: string; minutes: number; met: number; kcal: number }
export interface Favorite extends Base { name: string; kcal: number; protein?: number; carbs?: number; fat?: number; type: MealType }

export const SCHEMA_VERSION = 2

export class VitaDB extends Dexie {
  steps!: EntityTable<StepsDay, 'day'>
  meals!: EntityTable<Meal, 'id'>
  water!: EntityTable<WaterEntry, 'id'>
  supplements!: EntityTable<Supplement, 'id'>
  intakes!: EntityTable<Intake, 'id'>
  sleep!: EntityTable<SleepEntry, 'id'>
  workouts!: EntityTable<Workout, 'id'>
  favorites!: EntityTable<Favorite, 'id'>

  constructor(name = 'vita') {
    super(name)
    this.version(1).stores({
      steps: 'day',
      meals: '++id, day, ts',
      water: '++id, day, ts',
      supplements: '++id, active',
      intakes: '++id, day, supplementId, &[supplementId+day+time]',
      sleep: '++id, day',
      workouts: '++id, day, ts',
    })
    // v2: favorites table for quick meal entry. Existing rows stay untouched.
    this.version(2).stores({ favorites: '++id, name' })
  }
}

export const db = new VitaDB()

export const TABLES = ['steps', 'meals', 'water', 'supplements', 'intakes', 'sleep', 'workouts', 'favorites'] as const
export type TableName = (typeof TABLES)[number]
