import { useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import axios from 'axios'
import toast from 'react-hot-toast'
import { formatInr } from '../PayoutLimit/payoutLimitHelpers'

const API = `${import.meta.env.VITE_REACT_APP_ENDPOINT}/api/payout-config`

const formatWhen = (value) =>
  value
    ? new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
      }).format(new Date(value))
    : ''

// Store edit form: a seller's open request to raise this store's payout
// ceiling. "Set ceiling" fills the ceiling field; saving the store with a
// ceiling that covers the amount approves the request and tells the seller.
// Shown only to the people who decide ceiling requests.
const CeilingRequestBanner = ({ storeId, onUseAmount }) => {
  const [status, setStatus] = useState(null)
  const [rejecting, setRejecting] = useState(false)
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!storeId) {
      return
    }
    const token = sessionStorage.getItem('authToken')
    axios
      .get(`${API}/stores/${storeId}/ceiling-request`, { headers: { Authorization: token } })
      .then((response) => setStatus(response.data?.data || null))
      .catch(() => setStatus(null))
  }, [storeId])

  const request = status?.openRequest
  if (!status?.canDecide || !request) {
    return null
  }

  const reject = async () => {
    if (!comment.trim()) {
      setError('Please write the reason for rejecting')
      return
    }
    setBusy(true)
    setError('')
    try {
      const token = sessionStorage.getItem('authToken')
      await axios.post(
        `${API}/ceiling-requests/${request._id}/reject`,
        { comment: comment.trim() },
        { headers: { Authorization: token } }
      )
      toast.success('Request rejected. The seller has been told.')
      setStatus({ ...status, openRequest: null })
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not reject the request')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className='w-full md:w-[70%] rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm'>
      <p className='font-semibold text-amber-900'>Payout ceiling request waiting</p>
      <p className='mt-1 text-gray-800'>
        <b>{request.requestedByName || 'A store user'}</b>
        {request.requestedByRole ? ` (${request.requestedByRole})` : ''} needs a payout of{' '}
        <b>{formatInr(request.amount)}</b>. Current ceiling: <b>{formatInr(status.currentCeiling)}</b>.
      </p>
      {request.reason && <p className='mt-1 break-words text-gray-700'>Reason: {request.reason}</p>}
      <p className='mt-1 text-xs text-gray-500'>Asked {formatWhen(request.createdAt)}</p>
      <p className='mt-2 text-xs text-gray-600'>
        Raise the ceiling to at least this amount and click Update Details: the request is approved and the seller is
        notified.
      </p>

      {rejecting ? (
        <div className='mt-3 flex flex-col gap-2'>
          <textarea
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            maxLength={500}
            rows={2}
            placeholder='Reason for rejecting'
            className='resize-none rounded-lg border border-gray-300 bg-white px-3 py-2'
          />
          <div className='flex flex-wrap gap-2'>
            <button
              type='button'
              disabled={busy}
              onClick={reject}
              className='rounded bg-primary px-4 py-2 text-sm font-medium text-white disabled:opacity-60'
            >
              {busy ? 'Rejecting…' : 'Confirm reject'}
            </button>
            <button
              type='button'
              onClick={() => {
                setRejecting(false)
                setError('')
              }}
              className='rounded border border-gray-300 bg-white px-4 py-2 text-sm'
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className='mt-3 flex flex-wrap gap-2'>
          <button
            type='button'
            onClick={() => onUseAmount(request.amount)}
            className='rounded bg-primary px-4 py-2 text-sm font-medium text-white'
          >
            Set ceiling to {formatInr(request.amount)}
          </button>
          {request.canReject && (
            <button
              type='button'
              onClick={() => setRejecting(true)}
              className='rounded border border-gray-300 bg-white px-4 py-2 text-sm'
            >
              Reject
            </button>
          )}
        </div>
      )}
      {error && <p className='mt-2 text-red-600'>{error}</p>}
    </div>
  )
}

CeilingRequestBanner.propTypes = {
  storeId: PropTypes.string,
  onUseAmount: PropTypes.func.isRequired,
}

export default CeilingRequestBanner
