import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatPrice(manwon: number): string {
  if (manwon >= 10000) {
    const eok = Math.floor(manwon / 10000)
    const rem = manwon % 10000
    if (rem === 0) return `${eok}억`
    return `${eok}억 ${rem.toLocaleString()}만`
  }
  return `${manwon.toLocaleString()}만원`
}

export function formatChangeRate(rate: number): string {
  const sign = rate >= 0 ? '+' : ''
  return `${sign}${rate.toFixed(1)}%`
}

export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

export function getYearMonth(date: Date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  return `${y}${m}`
}

export function getPrevYearMonth(monthsBack: number, from: Date = new Date()): string {
  const d = new Date(from)
  d.setMonth(d.getMonth() - monthsBack)
  return getYearMonth(d)
}
