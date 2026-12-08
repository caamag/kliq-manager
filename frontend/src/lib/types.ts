export type Hour = { weekday: number; isOpen: boolean; open: string; close: string }

export type Establishment = {
  id: string
  name: string
  slug: string
  email: string
  phone: string | null
  address: string | null
  hours: Hour[]
}

export type Service = {
  id: string
  name: string
  description: string | null
  durationMin: number
  priceCents: number
  active: boolean
}

export type Shift = { weekday: number; start: string; end: string }

export type Professional = {
  id: string
  name: string
  phone: string | null
  email: string | null
  active: boolean
  serviceIds: string[]
  shifts: Shift[]
}

export type Appointment = {
  id: string
  code: string
  status: 'CONFIRMED' | 'CANCELLED'
  date: string
  start: string
  end: string
  priceCents: number
  customerName: string
  customerPhone: string
  customerEmail: string
  service: { id: string; name: string; durationMin: number }
  professional: { id: string; name: string }
  establishment: { name: string; address: string | null; phone: string | null }
}

export type Slot = { time: string; available: boolean }

export type PublicInfo = {
  name: string
  slug: string
  phone: string | null
  address: string | null
  today: string
  bookingWindowDays: number
  hours: Hour[]
  services: Omit<Service, 'active'>[]
  professionals: { id: string; name: string; serviceIds: string[]; weekdays: number[] }[]
}
