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
  /** tem senha de acesso à plataforma */
  hasAccess: boolean
  serviceIds: string[]
  shifts: Shift[]
  /** false: está além das vagas pagas (vagas extras vencidas) e saiu do agendamento online */
  bookable?: boolean
}

/** Quem está logado */
export type Me =
  | { role: 'admin' }
  | { role: 'professional'; professional: Professional; services: Pick<Service, 'id' | 'name' | 'durationMin' | 'priceCents'>[] }

export type Appointment = {
  id: string
  code: string
  status: 'CONFIRMED' | 'CANCELLED'
  cancelledByCustomer: boolean
  date: string
  start: string
  end: string
  priceCents: number
  customerName: string
  customerPhone: string
  customerEmail: string
  service: { id: string; name: string; durationMin: number }
  professional: { id: string; name: string }
  establishment: { name: string; slug: string; address: string | null; phone: string | null }
}

/** O que o cliente vê no link de cancelamento (sem telefone/e-mail) */
export type CustomerAppointment = {
  id: string
  status: 'CONFIRMED' | 'CANCELLED'
  cancelledByCustomer: boolean
  date: string
  start: string
  end: string
  priceCents: number
  customerFirstName: string
  service: { name: string; durationMin: number }
  professional: { name: string }
  establishment: { name: string; slug: string; address: string | null; phone: string | null }
  canCancel: boolean
}

export type Slot = { time: string; available: boolean }

export type Product = {
  id: string
  name: string
  description: string | null
  priceCents: number
  stock: number
}

export type ProductSale = {
  id: string
  productId: string
  productName: string
  quantity: number
  unitPriceCents: number
  totalCents: number
  date: string
  createdAt: string
}

type Ranked = { id: string; name: string; count: number; revenueCents: number }

export type Report = {
  from: string
  to: string
  months: { month: string; servicesCount: number; servicesCents: number; productsUnits: number; productsCents: number; cancelled: number }[]
  totals: {
    revenueCents: number
    servicesCents: number
    productsCents: number
    servicesCount: number
    productsUnits: number
    avgTicketCents: number
    cancelRate: number
    uniqueCustomers: number
    stockValueCents: number
  }
  byService: Ranked[]
  byProfessional: Ranked[]
  byProduct: { id: string; name: string; units: number; revenueCents: number }[]
  matrix: {
    services: { id: string; name: string }[]
    professionals: { id: string; name: string }[]
    cells: { serviceId: string; professionalId: string; count: number; revenueCents: number }[]
  }
  weekdays: number[]
}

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

/** Folga avulsa de um profissional (um dia, sem recorrência) */
export type TimeOff = { id: string; professionalId: string; professionalName: string; date: string; reason: string | null }
