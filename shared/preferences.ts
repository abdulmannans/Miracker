import type { Entry } from './health.ts'
export const diets = ['No restriction', 'Vegetarian', 'Vegan', 'Pescatarian', 'Non-vegetarian']
export const cuisines = ['Indian', 'Mediterranean', 'East Asian', 'Mexican', 'Middle Eastern']
export const allergens = [
  'Milk',
  'Egg',
  'Fish',
  'Shellfish',
  'Tree nuts',
  'Peanuts',
  'Wheat',
  'Soy',
  'Sesame',
  'Gluten',
]
export const prayers = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha']
export const prayerPlaces = ['Home', 'Masjid', 'Elsewhere']
export const prayerStatus = ['On time', 'Qaza']
export const fastStatuses = ['Fasting', 'Completed', 'Skipped']
export const week = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export type Preferences = {
  meals: boolean
  diet: string
  cuisines: string[]
  allergies: string[]
  avoid: string
  halal: boolean
  prayers: boolean
  zikr: boolean
  fasting: boolean
  fastDays: string[]
  whiteDays: boolean
  hijriOffset: number
  bmi: boolean
  advice: boolean
}
export function defaults(): Preferences {
  return {
    meals: false,
    diet: diets[0]!,
    cuisines: [],
    allergies: [],
    avoid: '',
    halal: false,
    prayers: false,
    zikr: false,
    fasting: false,
    fastDays: [],
    whiteDays: false,
    hijriOffset: 0,
    bmi: false,
    advice: true,
  }
}
function subset(v: string[], items: string[]) {
  return (
    Array.isArray(v) &&
    v.length <= items.length &&
    v.every((i) => items.includes(i)) &&
    new Set(v).size === v.length
  )
}
export function validPreferences(p: Preferences) {
  const template = defaults()
  return (
    !!p &&
    Object.keys(p).every((k) => Object.hasOwn(template, k)) &&
    (Object.keys(template) as (keyof Preferences)[]).every((k) => typeof p[k] === typeof template[k]) &&
    diets.includes(p.diet) &&
    subset(p.cuisines, cuisines) &&
    subset(p.allergies, allergens) &&
    subset(p.fastDays, week) &&
    p.avoid.length <= 200 &&
    Number.isInteger(p.hijriOffset) &&
    Math.abs(p.hijriOffset) <= 2
  )
}
export function adultBMI(height: number, weight: number) {
  if (!Number.isFinite(height) || !Number.isFinite(weight) || height <= 0 || weight <= 0) return null
  const value = weight / (height / 100) ** 2
  return {
    value: value.toFixed(1),
    category:
      value < 18.5 ? 'Underweight' : value < 25 ? 'Healthy weight' : value < 30 ? 'Overweight' : 'Obesity',
  }
}
export function latest(entries: Entry[], metric: string) {
  return entries.filter((r) => r.metric === metric).sort((a, b) => b.date.localeCompare(a.date))[0]
}
export function fastDay(day: string, p: Preferences) {
  const date = new Date(day + 'T12:00:00Z')
  const weekly = p.fastDays.includes(week[(date.getUTCDay() + 6) % 7]!)
  date.setUTCDate(date.getUTCDate() + p.hijriOffset)
  const formatter = new Intl.DateTimeFormat('en-US-u-ca-islamic-umalqura', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
  })
  const n = Number(formatter.formatToParts(date).find((part) => part.type === 'day')?.value)
  return { planned: weekly || (p.whiteDays && [13, 14, 15].includes(n)), label: formatter.format(date) }
}
