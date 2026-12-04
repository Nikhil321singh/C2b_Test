export const EMPTY_PAYOUT_FILTERS = {
  status: '',
  companyId: '',
  storeId: '',
  approvalStatus: '',
  linkState: '',
  paidBy: '',
  decidedBy: '',
  createdFrom: '',
  createdTo: '',
  paidFrom: '',
  paidTo: '',
}

export const STATUS_OPTIONS = [
  ['AWAITING_VPA', 'Awaiting customer details'],
  ['EXPIRED', 'Link expired'],
  ['PENDING_APPROVAL', 'Pending approval'],
  ['READY_FOR_PAYMENT', 'Ready for payment'],
  ['PROCESSING', 'Processing'],
  ['STATUS_UNKNOWN', 'Status unknown'],
  ['SUCCESS', 'Success'],
  ['FAILED', 'Failed'],
  ['REJECTED', 'Rejected'],
]

export const APPROVAL_OPTIONS = [
  ['NOT_REQUIRED', 'Not required'],
  ['PENDING', 'Pending'],
  ['APPROVED', 'Approved'],
  ['REJECTED', 'Rejected'],
]

export const LINK_OPTIONS = [
  ['NOT_SENT', 'Not sent'],
  ['DELIVERED', 'Delivered'],
  ['FAILED', 'Failed'],
]

const DATE_RANGES = [
  ['createdFrom', 'createdTo', 'Created'],
  ['paidFrom', 'paidTo', 'Paid on'],
]

// A date range whose From day is after its To day is not sent to the server.
export const invalidDateRanges = (filters) =>
  DATE_RANGES.filter(
    ([fromKey, toKey]) =>
      filters[fromKey] && filters[toKey] && filters[fromKey] > filters[toKey]
  ).map(([, , label]) => label)

export const payoutFilterParams = (filters) => {
  const params = {}
  Object.entries(filters).forEach(([key, value]) => {
    if (value) {
      params[key] = value
    }
  })
  DATE_RANGES.forEach(([fromKey, toKey]) => {
    if (params[fromKey] && params[toKey] && params[fromKey] > params[toKey]) {
      delete params[fromKey]
      delete params[toKey]
    }
  })
  return params
}

export const activeFilterCount = (filters) =>
  Object.values(filters).filter(Boolean).length
