import { useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import axios from 'axios'
import toast from 'react-hot-toast'
import { BeatLoader } from 'react-spinners'
import LimitModal, { MODAL_BUTTON } from '../PayoutLimit/LimitModal'
import { formatInr } from '../PayoutLimit/payoutLimitHelpers'

const API = `${import.meta.env.VITE_REACT_APP_ENDPOINT}/api/payout-config`

// Shown on the Sell Now screen when the payout is above the store's payout
// ceiling. The seller asks for a higher ceiling with a reason and waits; a
// notification tells them when they can click Sell Now again. The ceiling
// itself is never shown to the seller.
const CeilingBlockedModal = ({ details, onClose }) => {
  const [status, setStatus] = useState(null)
  const [loading, setLoading] = useState(true)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  useEffect(() => {
    const token = sessionStorage.getItem('authToken')
    axios
      .get(`${API}/stores/${details.storeId}/ceiling-request`, {
        headers: { Authorization: token },
      })
      .then((response) => setStatus(response.data?.data || null))
      .catch(() => setStatus(null))
      .finally(() => setLoading(false))
  }, [details.storeId])

  const open = status?.openRequest
  const canAsk = !loading && !sent && !open && Boolean(status?.canRequest)

  const submit = async (event) => {
    event.preventDefault()
    if (reason.trim().length < 5) {
      setError('Please explain why the store needs a higher ceiling (at least 5 characters)')
      return
    }
    setBusy(true)
    setError('')
    try {
      const token = sessionStorage.getItem('authToken')
      await axios.post(
        `${API}/ceiling-requests`,
        {
          storeId: details.storeId,
          leadId: details.leadId,
          amount: details.neededAmount,
          reason: reason.trim(),
        },
        { headers: { Authorization: token } }
      )
      toast.success('Request sent. You will get a notification when it is decided.')
      setSent(true)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not send the request')
    } finally {
      setBusy(false)
    }
  }

  return (
    <LimitModal
      title='Payout above store ceiling'
      subtitle={status?.storeName ? `${status.storeName} can't complete this sale yet.` : "Your store can't complete this sale yet."}
      onClose={onClose}
      onSubmit={canAsk ? submit : undefined}
      layer='z-[1100]'
      footer={
        <>
          <button type='button' onClick={onClose} className={`${MODAL_BUTTON} border border-gray-300`}>
            {canAsk ? 'Not now' : 'Close'}
          </button>
          {canAsk && (
            <button type='submit' disabled={busy} className={`${MODAL_BUTTON} bg-primary text-white hover:opacity-90`}>
              {busy ? 'Sending…' : 'Request higher ceiling'}
            </button>
          )}
        </>
      }
    >
      <div className='flex flex-col gap-4'>
        <div className='rounded-lg bg-rose-50 px-4 py-3 text-center'>
          <p className='text-xs text-gray-500'>This sale needs</p>
          <p className='break-words text-lg font-bold text-primary'>{formatInr(details.neededAmount)}</p>
        </div>

        {loading && (
          <div className='flex justify-center py-2'>
            <BeatLoader color='var(--primary-color)' size={10} />
          </div>
        )}

        {!loading && sent && (
          <p className='rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800'>
            Request sent. You will get a notification when the ceiling is raised, then open this device again and click
            Sell Now.
          </p>
        )}

        {!loading && !sent && open && (
          <p className='rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm'>
            {open.mine
              ? `You already asked for a ${formatInr(open.amount)} payout. You will get a notification when it is decided.`
              : 'A ceiling request for this store is already waiting for approval. Please try again once it is decided.'}
          </p>
        )}

        {canAsk && (
          <>
            <p className='rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-800'>
              The payout is above the most this store may pay for one device. Your request goes to Super Admin and the
              company&apos;s Admins. They raise the store ceiling, then you can sell.
            </p>
            <label className='flex flex-col gap-1.5'>
              <span className='text-sm font-medium'>
                Why should this payout be allowed?<span className='text-red-500'>*</span>
              </span>
              <textarea
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                maxLength={500}
                rows={3}
                placeholder='e.g. Customer is selling a new flagship phone in top condition'
                className='resize-none rounded-lg border border-gray-300 px-3 py-2.5 text-base sm:text-sm'
                required
              />
            </label>
          </>
        )}

        {!loading && !sent && !open && !status?.canRequest && (
          <p className='text-sm text-gray-600'>
            Please ask your Company Admin or Super Admin to raise the store&apos;s payout ceiling.
          </p>
        )}

        {error && <p className='text-sm text-red-600'>{error}</p>}
      </div>
    </LimitModal>
  )
}

CeilingBlockedModal.propTypes = {
  details: PropTypes.shape({
    storeId: PropTypes.string.isRequired,
    leadId: PropTypes.string.isRequired,
    neededAmount: PropTypes.number.isRequired,
  }).isRequired,
  onClose: PropTypes.func.isRequired,
}

export default CeilingBlockedModal
