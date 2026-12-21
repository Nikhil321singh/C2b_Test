export const PAGE_SIZE = 20

export const STATUS = {
  NOT_BOOKED: 'Not Booked',
  BOOKED: 'Booked',
  PICKUP_REGISTERED: 'Pickup Registered',
  OUT_FOR_PICKUP: 'Out For Pickup',
  PICKUP_COMPLETE: 'Pickup Complete',
  IN_TRANSIT: 'In Transit',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
}

// Forward order a manual shipment moves through.
export const STATUS_ORDER = [
  STATUS.BOOKED,
  STATUS.PICKUP_REGISTERED,
  STATUS.OUT_FOR_PICKUP,
  STATUS.PICKUP_COMPLETE,
  STATUS.IN_TRANSIT,
  STATUS.DELIVERED,
]

// Where a lot came from: raised manually (store / pickup flow) or sent from
// Customer Payouts after the customer was paid through HSBC.
export const SOURCE = {
  MANUAL: 'MANUAL',
  PAYOUT: 'PAYOUT',
}

export const SOURCE_LABELS = {
  [SOURCE.MANUAL]: 'Manual',
  [SOURCE.PAYOUT]: 'Customer Payout',
}

export const SOURCE_STYLES = {
  [SOURCE.MANUAL]: 'bg-gray-100 text-gray-700 border-gray-300',
  [SOURCE.PAYOUT]: 'bg-emerald-50 text-emerald-700 border-emerald-200',
}

export const sourceOf = (lead) => (lead.source === SOURCE.PAYOUT ? SOURCE.PAYOUT : SOURCE.MANUAL)

export const EDITABLE_STATUSES = [STATUS.NOT_BOOKED, STATUS.CANCELLED]
export const CANCELLABLE_STATUSES = [STATUS.BOOKED, STATUS.PICKUP_REGISTERED, STATUS.OUT_FOR_PICKUP]

export const STATUS_STYLES = {
  [STATUS.NOT_BOOKED]: 'bg-gray-100 text-gray-700 border-gray-300',
  [STATUS.BOOKED]: 'bg-blue-50 text-blue-700 border-blue-200',
  [STATUS.PICKUP_REGISTERED]: 'bg-sky-50 text-sky-700 border-sky-200',
  [STATUS.OUT_FOR_PICKUP]: 'bg-amber-50 text-amber-700 border-amber-200',
  [STATUS.PICKUP_COMPLETE]: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  [STATUS.IN_TRANSIT]: 'bg-purple-50 text-purple-700 border-purple-200',
  [STATUS.DELIVERED]: 'bg-green-50 text-green-700 border-green-200',
  [STATUS.CANCELLED]: 'bg-red-50 text-red-700 border-red-200',
}

export const HISTORY_LABELS = {
  AMOUNT_EDIT: 'Amount edited',
  PACKAGE_EDIT: 'Package edited',
  BOOKED: 'Booked',
  STATUS_CHANGE: 'Status changed',
  CANCELLED: 'Cancelled',
  RE_TRANSIT: 'Re-transit booked',
  BOOKING_FAILED: 'Bluedart booking failed',
}

// Header and cell styling shared with the other admin tables.
export const TH =
  'px-3 py-3 text-sm md:text-[15px] font-semibold tracking-wide whitespace-nowrap align-middle text-center'
export const TD = 'px-3 py-3 text-sm md:text-base text-center align-middle text-gray-700'
export const SUB_TEXT = 'text-xs text-gray-500 mt-0.5'
export const SHADOW =
  'shadow-[1px_1px_2px_0px_rgba(0,0,0,0.158),-1px_-1px_2px_0px_rgba(0,0,0,0.034)]'

export const formatPrice = (value) =>
  `₹${Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`

export const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString('en-GB') : '—'

export const formatDateTime = (value) =>
  value ? new Date(value).toLocaleString('en-GB') : '—'

export const orDash = (value) =>
  value === 0 || value ? value : '—'

export const isUrl = (value) => /^https?:\/\//i.test(String(value || ''))

export const deviceVariant = (lead) =>
  [lead.ram, lead.storage].filter(Boolean).join(' / ')

// Description from the lead: model, configuration and grade.
export const describeLead = (lead) =>
  [
    lead.deviceName,
    deviceVariant(lead),
    lead.grade ? `Grade ${lead.grade}` : '',
  ]
    .filter(Boolean)
    .join(', ')

export const formatDimensions = (d = {}) =>
  `${d.length ?? 12} × ${d.width ?? 12} × ${d.height ?? 12} cm`

export const statusLabel = (lead) =>
  lead.logisticsStatus === STATUS.BOOKED && lead.reTransitCount > 0
    ? 'Booked (Re-transit)'
    : lead.logisticsStatus


/* ------------------------------ PIE CHART ------------------------------ */

export const CHART_GROUPS = [
  { value: 'status', label: 'Logistics Status' },
  { value: 'company', label: 'Company' },
  { value: 'storeLocation', label: 'Store Location' },
  { value: 'courier', label: 'Courier Name' },
]

export const CHART_MEASURES = [
  { value: 'items', label: 'Items' },
  { value: 'amount', label: 'Amount' },
  { value: 'weight', label: 'Weight' },
]

// Status colours follow the pipeline (the CR's hues, adjusted so neighbours
// stay apart for colour-blind users); Cancelled is grey.
export const STATUS_COLORS = {
  [STATUS.NOT_BOOKED]: '#D93A56',
  [STATUS.BOOKED]: '#ef7d22',
  [STATUS.PICKUP_REGISTERED]: '#9a6b00',
  [STATUS.OUT_FOR_PICKUP]: '#8db826',
  [STATUS.PICKUP_COMPLETE]: '#008c7e',
  [STATUS.IN_TRANSIT]: '#2f86e3',
  [STATUS.DELIVERED]: '#16702c',
  [STATUS.CANCELLED]: '#9e9e9e',
}

// Company / location / courier slices, biggest first; Others is grey.
export const SERIES_COLORS = [
  '#257de0',
  '#f47230',
  '#00b894',
  '#f2a600',
  '#ee7fac',
  '#008a17',
  '#6a4ce2',
  '#ec4647',
]
export const OTHERS_COLOR = '#9e9e9e'
export const EMPTY_COLOR = '#d4d4d4'

export const formatCount = (value) => Number(value || 0).toLocaleString('en-IN')

export const formatWeight = (value) =>
  `${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })} kg`

// Short rupee figure for the donut centre: ₹4.25 L, ₹1.20 Cr.
export const formatPriceShort = (value) => {
  const n = Number(value || 0)
  if (n >= 1e7) {
    return `₹${(n / 1e7).toFixed(2)} Cr`
  }
  if (n >= 1e5) {
    return `₹${(n / 1e5).toFixed(2)} L`
  }
  return formatPrice(n)
}

/* ------------------------------ PAGINATION ----------------------------- */

export const PAGE_GAP = 'gap'

/**
 * Page numbers to show, 0-based, with PAGE_GAP for skipped runs: every page when
 * there are few, otherwise the first, the last and the pages around the
 * current one - e.g. 1 2 3 4 5 … 40, 1 … 9 10 11 … 40, 1 … 36 37 38 39 40.
 */
export const pageItems = (page, totalPages, around = 1) => {
  const slots = around * 2 + 5
  if (totalPages <= slots) {
    return Array.from({ length: totalPages }, (_, i) => i)
  }
  const last = totalPages - 1
  const edgeRun = slots - 2 // pages shown together at either end
  if (page < edgeRun - 1) {
    return [...Array.from({ length: edgeRun }, (_, i) => i), PAGE_GAP, last]
  }
  if (page > last - edgeRun + 1) {
    return [0, PAGE_GAP, ...Array.from({ length: edgeRun }, (_, i) => last - edgeRun + 1 + i)]
  }
  return [
    0,
    PAGE_GAP,
    ...Array.from({ length: around * 2 + 1 }, (_, i) => page - around + i),
    PAGE_GAP,
    last,
  ]
}
