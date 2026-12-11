import { useCallback, useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import axios from 'axios'
import toast from 'react-hot-toast'
import { BeatLoader } from 'react-spinners'
import DataCard, { CardField } from '../DataCard/DataCard'
import ListPagination from '../ListPagination/ListPagination'
import { PAGE_SIZE } from '../ListPagination/listPaging'
import { Chip } from './PayoutLimitParts'
import { REQUEST_STATUS, formatInr, requestNote } from './payoutLimitHelpers'

// Same table look as Customer Payouts.
const TH_CLASS = 'px-4 py-2 text-sm font-medium md:px-6 md:py-3 md:text-base whitespace-nowrap text-center'
const TD_CLASS = 'px-4 py-2 text-sm text-center md:px-6 md:py-3 md:text-base'
const rowBackground = (index) => (index % 2 === 0 ? 'bg-gray-200' : 'bg-white')

const FILTERS = [
  ['', 'All'],
  ['open', 'Pending'],
  ['APPROVED', 'Approved'],
  ['REJECTED', 'Rejected'],
]

const HEADERS = ['Date', 'Amount asked', 'Reason', 'Status', 'Approver note', 'Actions']

const formatDate = (value) =>
  new Date(value).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

const StatusChip = ({ status }) => {
  const info = REQUEST_STATUS[status] || { label: status, tone: 'gray' }
  return <Chip tone={info.tone}>{info.label}</Chip>
}

StatusChip.propTypes = { status: PropTypes.string.isRequired }

// Only a pending request can be cancelled; decided ones show "-".
const RowActions = ({ request, onCancel }) => {
  if (!request.canCancel) {
    return <span className='text-gray-400'>-</span>
  }
  return (
    <div className='flex flex-wrap justify-center gap-2'>
      <button type='button' onClick={() => onCancel(request)} className='rounded-md border border-gray-300 bg-white px-3 py-1 text-sm'>
        Cancel
      </button>
    </div>
  )
}

RowActions.propTypes = {
  request: PropTypes.object.isRequired,
  onCancel: PropTypes.func.isRequired,
}

// A Sale User's own requests for more limit (the server sends only theirs).
const MyRequests = ({ reloadKey, onChanged }) => {
  const [filter, setFilter] = useState('')
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const token = sessionStorage.getItem('authToken')
      const response = await axios.get(`${import.meta.env.VITE_REACT_APP_ENDPOINT}/api/payout-config/limit-requests`, {
        headers: { Authorization: token },
        params: { status: filter || undefined, page, limit: PAGE_SIZE },
      })
      const result = response.data?.data || {}
      setItems(result.items || [])
      setTotal(result.total || 0)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not load your requests')
    } finally {
      setLoading(false)
    }
  }, [filter, page])

  useEffect(() => {
    load()
  }, [load, reloadKey])

  const cancel = async (request) => {
    if (!window.confirm(`Cancel your request for ${formatInr(request.amount)}?`)) {
      return
    }
    try {
      const token = sessionStorage.getItem('authToken')
      await axios.post(
        `${import.meta.env.VITE_REACT_APP_ENDPOINT}/api/payout-config/limit-requests/${request._id}/cancel`,
        {},
        { headers: { Authorization: token } }
      )
      toast.success('Request cancelled')
      load()
      onChanged()
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || 'Could not cancel the request')
    }
  }

  const emptyText = filter ? 'No requests here.' : 'You have not asked for more limit yet.'

  return (
    <section className='flex flex-col gap-3'>
      {/* Phones: heading, then the 4 tabs as equal parts of one full-width bar.
          Tablets and up: heading left, tabs right. */}
      <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
        <h2 className='text-lg font-semibold text-gray-900'>My requests</h2>
        <div
          role='tablist'
          aria-label='Request status'
          className='grid w-full grid-cols-4 gap-1 rounded-full border border-gray-300 bg-white p-1 sm:inline-flex sm:w-auto'
        >
          {FILTERS.map(([value, label]) => (
            <button
              key={value}
              type='button'
              role='tab'
              aria-selected={filter === value}
              onClick={() => {
                setFilter(value)
                setPage(1)
              }}
              className={`min-w-0 truncate whitespace-nowrap rounded-full px-1 py-1.5 text-center text-xs font-medium transition-colors min-[360px]:text-sm sm:px-4 sm:py-1 ${
                filter === value ? 'bg-primary text-white' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && <p className='text-sm text-red-600'>{error}</p>}
      {loading && (
        <div className='flex justify-center py-6'>
          <BeatLoader color='var(--primary-color)' size={12} />
        </div>
      )}

      {!loading && !error && items.length === 0 && (
        <p className='rounded-xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500'>{emptyText}</p>
      )}

      {!loading && items.length > 0 && (
        <>
          {/* Phones and tablets: cards */}
          <div className='grid grid-cols-1 gap-3 md:grid-cols-2 lg:hidden'>
            {items.map((request) => (
              <DataCard
                key={request._id}
                title='More limit asked'
                subtitle={formatDate(request.createdAt)}
                amount={formatInr(request.amount)}
                badges={<StatusChip status={request.status} />}
                actions={<RowActions request={request} onCancel={cancel} />}
              >
                <CardField label='Reason'>{request.reason}</CardField>
                <CardField label='Approver note'>{requestNote(request)}</CardField>
              </DataCard>
            ))}
          </div>

          {/* Laptops and desktops: table */}
          <div className='hidden lg:block'>
            <div className='overflow-x-auto rounded-md border border-gray-300'>
              <table className='w-full'>
                <thead className='bg-primary text-white'>
                  <tr>
                    {HEADERS.map((header) => (
                      <th key={header} className={TH_CLASS}>
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((request, index) => (
                    <tr key={request._id} className={rowBackground(index)}>
                      <td className={`${TD_CLASS} whitespace-nowrap`}>{formatDate(request.createdAt)}</td>
                      <td className={`${TD_CLASS} whitespace-nowrap font-semibold`}>{formatInr(request.amount)}</td>
                      <td className={`${TD_CLASS} max-w-xs text-left`}>{request.reason}</td>
                      <td className={TD_CLASS}>
                        <StatusChip status={request.status} />
                      </td>
                      <td className={`${TD_CLASS} max-w-xs text-left`}>{requestNote(request)}</td>
                      <td className={TD_CLASS}>
                        <RowActions request={request} onCancel={cancel} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <ListPagination page={page} pageSize={PAGE_SIZE} total={total} disabled={loading} onPageChange={setPage} />
    </section>
  )
}

MyRequests.propTypes = {
  reloadKey: PropTypes.number.isRequired,
  onChanged: PropTypes.func.isRequired,
}

export default MyRequests
