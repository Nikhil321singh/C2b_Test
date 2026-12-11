import { useCallback, useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import axios from 'axios'
import toast from 'react-hot-toast'
import DataCard, { CardField } from '../DataCard/DataCard'
import ListPagination from '../ListPagination/ListPagination'
import { PAGE_SIZE, useDebouncedValue } from '../ListPagination/listPaging'
import LimitFilterBar, { EMPTY_FILTERS } from './LimitFilterBar'
import LimitModal, { MODAL_BUTTON } from './LimitModal'
import { Chip, LoadingOverlay } from './PayoutLimitParts'
import { REQUEST_STATUS, formatInr, requestNote } from './payoutLimitHelpers'

// "All" first: the screen opens with every request.
const FILTERS = [
  ['', 'All'],
  ['open', 'Pending'],
  ['APPROVED', 'Approved'],
  ['REJECTED', 'Rejected'],
]

const KIND_LABEL = {
  REQUEST: 'asked',
  APPROVE: 'approved',
  REJECT: 'rejected',
  CANCEL: 'cancelled',
}

const ACTION_TEXT = {
  APPROVE: {
    title: 'Approve request',
    button: 'Approve',
    note: 'The amount is added to the store\'s limit straight away, and the requester is notified.',
    commentLabel: 'Comment (optional)',
  },
  REJECT: {
    title: 'Reject request',
    button: 'Reject',
    note: 'The limit does not change. The requester sees your reason.',
    commentLabel: 'Reason for rejecting',
  },
}

export const ActionModal = ({ request, action, onClose, onDone }) => {
  const text = ACTION_TEXT[action]
  const [comment, setComment] = useState('')
  const [amount, setAmount] = useState(String(request.amount))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const needsComment = action === 'REJECT'

  const submit = async (event) => {
    event.preventDefault()
    if (needsComment && comment.trim().length < 3) {
      setError('Please write a short message')
      return
    }
    if (action === 'APPROVE' && !(Number(amount) >= 1)) {
      setError('Enter the amount to approve (at least ₹1)')
      return
    }
    setBusy(true)
    setError('')
    try {
      const token = sessionStorage.getItem('authToken')
      const requestUrl = `${import.meta.env.VITE_REACT_APP_ENDPOINT}/api/payout-config/limit-requests/${request._id}`
      await axios.post(
        `${requestUrl}/decision`,
        {
          action,
          comment: comment.trim(),
          ...(action === 'APPROVE' ? { approvedAmount: Number(amount) } : {}),
        },
        { headers: { Authorization: token } }
      )
      toast.success(`${text.button}: done`)
      onDone()
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not update the request')
    } finally {
      setBusy(false)
    }
  }

  return (
    <LimitModal
      title={text.title}
      subtitle={`${request.storeName}${request.companyName ? ` (${request.companyName})` : ''} · ${formatInr(request.amount)} asked by ${request.requestedByName || 'store user'}`}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <button type='button' onClick={onClose} className={`${MODAL_BUTTON} border border-gray-300`}>
            Cancel
          </button>
          <button type='submit' disabled={busy} className={`${MODAL_BUTTON} ${action === 'REJECT' ? 'bg-red-600' : 'bg-primary'} text-white`}>
            {busy ? 'Saving…' : text.button}
          </button>
        </>
      }
    >
      <div className='flex flex-col gap-4'>
        <p className='text-xs text-blue-800 bg-blue-50 border border-blue-200 rounded-lg p-3'>{text.note}</p>
        {action === 'APPROVE' && (
          <label className='flex flex-col gap-1.5'>
            <span className='text-sm font-medium'>Amount to add (₹)</span>
            <input
              type='number'
              inputMode='numeric'
              min='1'
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              className='border border-gray-300 px-3 py-2.5 rounded-lg text-base sm:text-sm'
            />
            <span className='text-xs text-gray-500'>You can approve less (or more) than asked.</span>
          </label>
        )}
        <label className='flex flex-col gap-1.5'>
          <span className='text-sm font-medium'>
            {text.commentLabel}
            {needsComment && <span className='text-red-500'>*</span>}
          </span>
          <textarea
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            maxLength={500}
            rows={3}
            className='border border-gray-300 px-3 py-2.5 rounded-lg text-base sm:text-sm resize-none'
          />
        </label>
        {error && <p className='text-sm text-red-600'>{error}</p>}
      </div>
    </LimitModal>
  )
}

ActionModal.propTypes = {
  request: PropTypes.object.isRequired,
  action: PropTypes.oneOf(['APPROVE', 'REJECT']).isRequired,
  onClose: PropTypes.func.isRequired,
  onDone: PropTypes.func.isRequired,
}

// Same table look as Customer Payouts.
const TH_CLASS = 'px-4 py-2 text-sm font-medium md:px-6 md:py-3 md:text-base whitespace-nowrap text-center'
const TD_CLASS = 'px-4 py-2 text-sm text-center md:px-6 md:py-3 md:text-base'
const rowBackground = (index) => (index % 2 === 0 ? 'bg-gray-200' : 'bg-white')

const HEADERS = ['Date', 'Raised by', 'Store', 'Company', 'Amount asked', 'Reason', 'Status', 'Approver note', 'Actions']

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

const RaisedBy = ({ request }) => (
  <span>
    {request.mine ? 'You' : request.requestedByName || 'Store user'}
    {!request.mine && request.requestedByRole && (
      <span className='block text-xs text-gray-500'>{request.requestedByRole}</span>
    )}
  </span>
)

RaisedBy.propTypes = { request: PropTypes.object.isRequired }

const BUTTON = 'rounded-md px-3 py-1 text-sm whitespace-nowrap'

const RequestActions = ({ request, onAction, onCancel, onView }) => (
  <div className='flex flex-wrap justify-center gap-2'>
    {request.canDecide && (
      <>
        <button type='button' onClick={() => onAction(request, 'APPROVE')} className={`${BUTTON} bg-emerald-600 text-white`}>
          Approve
        </button>
        <button type='button' onClick={() => onAction(request, 'REJECT')} className={`${BUTTON} bg-red-600 text-white`}>
          Reject
        </button>
      </>
    )}
    {request.canCancel && (
      <button type='button' onClick={() => onCancel(request)} className={`${BUTTON} border border-gray-300 bg-white`}>
        Cancel
      </button>
    )}
    <button type='button' onClick={() => onView(request)} className={`${BUTTON} border border-primary text-primary bg-white`}>
      Details
    </button>
  </div>
)

RequestActions.propTypes = {
  request: PropTypes.object.isRequired,
  onAction: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
  onView: PropTypes.func.isRequired,
}

// Full request: who raised it, the reason and the decision.
const RequestDetailsModal = ({ request, onClose }) => (
  <LimitModal
    title={`${formatInr(request.amount)} more requested`}
    subtitle={formatDate(request.createdAt)}
    headerExtra={<StatusChip status={request.status} />}
    onClose={onClose}
    size='lg'
    footer={
      <button type='button' onClick={onClose} className={`${MODAL_BUTTON} border border-gray-300`}>
        Close
      </button>
    }
  >
    <div className='flex flex-col gap-4'>
      <dl className='grid grid-cols-1 gap-x-4 gap-y-2 rounded-lg bg-gray-50 px-3 py-3 text-sm sm:grid-cols-3'>
        <div>
          <dt className='text-xs text-gray-500'>Raised by</dt>
          <dd className='font-medium text-gray-900'><RaisedBy request={request} /></dd>
        </div>
        <div>
          <dt className='text-xs text-gray-500'>Store</dt>
          <dd className='break-words font-medium text-gray-900'>{request.storeName || '-'}</dd>
        </div>
        <div>
          <dt className='text-xs text-gray-500'>Company</dt>
          <dd className='break-words font-medium text-gray-900'>{request.companyName || '-'}</dd>
        </div>
      </dl>
      <ul className='flex flex-col gap-2 text-sm'>
        {/* Newest first, like every other list on this screen. */}
        {[...(request.messages || [])].reverse().map((message, index) => (
          <li key={`${message.at}-${index}`} className='rounded-lg border border-gray-200 px-3 py-2'>
            <span className='text-xs text-gray-500'>
              {message.byName || 'Someone'} ({message.byRole}) {KIND_LABEL[message.kind] || ''}
              {message.at ? ` · ${formatDate(message.at)}` : ''}
            </span>
            {message.text && <p className='break-words text-gray-800'>{message.text}</p>}
          </li>
        ))}
      </ul>
      {request.status === 'APPROVED' && (
        <p className='text-sm text-green-800'>
          {formatInr(request.approvedAmount)} added{request.decidedByName ? ` by ${request.decidedByName}` : ''}.
        </p>
      )}
    </div>
  </LimitModal>
)

RequestDetailsModal.propTypes = {
  request: PropTypes.object.isRequired,
  onClose: PropTypes.func.isRequired,
}

const LimitRequestsTab = ({ reloadKey, onChanged }) => {
  const [filter, setFilter] = useState('')
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [companies, setCompanies] = useState([])
  const searchText = useDebouncedValue(filters.search)
  const { companyId, from, to } = filters
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [acting, setActing] = useState(null)
  const [viewing, setViewing] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const token = sessionStorage.getItem('authToken')
      const response = await axios.get(`${import.meta.env.VITE_REACT_APP_ENDPOINT}/api/payout-config/limit-requests`, {
        headers: { Authorization: token },
        params: {
          status: filter || undefined,
          page,
          limit: PAGE_SIZE,
          search: searchText.trim() || undefined,
          companyId: companyId || undefined,
          from: from || undefined,
          to: to || undefined,
        },
      })
      const result = response.data?.data || {}
      setItems(result.items || [])
      setTotal(result.total || 0)
      setCompanies(result.companies || [])
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not load requests')
    } finally {
      setLoading(false)
    }
  }, [filter, page, searchText, companyId, from, to])

  useEffect(() => {
    load()
  }, [load, reloadKey])

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  // The last request on the last page was decided or cancelled: step back.
  useEffect(() => {
    if (page > pages) {
      setPage(pages)
    }
  }, [page, pages])

  const changeFilter = (value) => {
    setFilter(value)
    setPage(1)
  }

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

  const onAction = (request, action) => setActing({ request, action })

  return (
    <div className='flex flex-col gap-2'>
      <LoadingOverlay loading={loading} />
      <LimitFilterBar
        filters={filters}
        onChange={(next) => {
          setPage(1)
          setFilters(next)
        }}
        companies={companies}
        dateLabel='Raised'
      />
      <div className='flex flex-wrap gap-2 pt-1'>
        {FILTERS.map(([value, label]) => (
          <button
            key={value}
            type='button'
            onClick={() => changeFilter(value)}
            className={`px-4 py-1.5 rounded-full text-sm border ${filter === value ? 'bg-primary text-white border-transparent' : 'bg-white border-gray-300'}`}
          >
            {label}
          </button>
        ))}
      </div>
      {error && <p className='text-sm text-red-600'>{error}</p>}

      {/* Phones and tablets: cards */}
      <div className='my-2 grid grid-cols-1 gap-3 md:grid-cols-2 lg:hidden'>
        {items.map((request) => (
          <DataCard
            key={request._id}
            title={request.storeName || 'Store'}
            subtitle={formatDate(request.createdAt)}
            amount={formatInr(request.amount)}
            badges={<StatusChip status={request.status} />}
            actions={<RequestActions request={request} onAction={onAction} onCancel={cancel} onView={setViewing} />}
          >
            <CardField label='Raised by'><RaisedBy request={request} /></CardField>
            <CardField label='Company'>{request.companyName || '-'}</CardField>
            <CardField label='Reason'>{request.reason}</CardField>
            <CardField label='Approver note'>{requestNote(request)}</CardField>
          </DataCard>
        ))}
        {!loading && !error && items.length === 0 && (
          <p className='col-span-full rounded-md border border-gray-300 p-8 text-center text-gray-500'>No requests here.</p>
        )}
      </div>

      {/* Laptops and desktops: table */}
      <div className='my-2 hidden lg:block'>
        <div className='overflow-x-auto border border-gray-300 rounded-md'>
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
                  <td className={TD_CLASS}><RaisedBy request={request} /></td>
                  <td className={TD_CLASS}>{request.storeName || '-'}</td>
                  <td className={TD_CLASS}>{request.companyName || '-'}</td>
                  <td className={`${TD_CLASS} whitespace-nowrap font-semibold`}>{formatInr(request.amount)}</td>
                  <td className={`${TD_CLASS} min-w-[180px] max-w-xs text-left`}>{request.reason}</td>
                  <td className={TD_CLASS}><StatusChip status={request.status} /></td>
                  <td className={`${TD_CLASS} min-w-[160px] max-w-xs text-left`}>{requestNote(request)}</td>
                  <td className={TD_CLASS}>
                    <RequestActions request={request} onAction={onAction} onCancel={cancel} onView={setViewing} />
                  </td>
                </tr>
              ))}
              {!loading && !error && items.length === 0 && (
                <tr>
                  <td colSpan={HEADERS.length} className='p-8 text-center text-gray-500'>
                    No requests here.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ListPagination page={page} pageSize={PAGE_SIZE} total={total} disabled={loading} onPageChange={setPage} />

      {acting && (
        <ActionModal
          request={acting.request}
          action={acting.action}
          onClose={() => setActing(null)}
          onDone={() => {
            setActing(null)
            load()
            onChanged()
          }}
        />
      )}
      {viewing && <RequestDetailsModal request={viewing} onClose={() => setViewing(null)} />}
    </div>
  )
}

LimitRequestsTab.propTypes = {
  reloadKey: PropTypes.number,
  onChanged: PropTypes.func.isRequired,
}

export default LimitRequestsTab
