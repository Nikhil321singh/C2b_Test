import { useState } from 'react'
import PropTypes from 'prop-types'

// Shared, responsive filter controls for the Customer Payouts and Store
// Payments screens. Phones: one full-width field per row, panel folded behind
// a "Filters" button. Tablets and up: fields side by side, always open.

const FIELD_CLASS =
  'w-full border border-gray-300 rounded-md px-2 py-2 text-sm bg-white sm:min-w-[160px]'

export const SelectFilter = ({ label, value, onChange, options, allLabel }) => (
  <label className='flex w-full flex-col gap-1 text-xs font-medium text-gray-600 sm:w-auto'>
    {label}
    <select
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={FIELD_CLASS}
    >
      <option value=''>{allLabel}</option>
      {options.map(([optionValue, optionLabel]) => (
        <option key={optionValue} value={optionValue}>
          {optionLabel}
        </option>
      ))}
    </select>
  </label>
)

SelectFilter.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  options: PropTypes.arrayOf(PropTypes.arrayOf(PropTypes.string)).isRequired,
  allLabel: PropTypes.string.isRequired,
}

const DATE_CLASS =
  'min-w-0 flex-1 border border-gray-300 rounded-md px-2 py-2 text-sm bg-white sm:w-[150px] sm:flex-none'

export const DateRangeFilter = ({ label, from, to, onFrom, onTo }) => (
  <div className='flex w-full flex-col gap-1 text-xs font-medium text-gray-600 sm:w-auto'>
    {label}
    <div className='flex w-full items-center gap-1'>
      <input
        type='date'
        aria-label={`${label} from`}
        value={from}
        max={to || undefined}
        onChange={(event) => onFrom(event.target.value)}
        className={DATE_CLASS}
      />
      <span className='shrink-0'>to</span>
      <input
        type='date'
        aria-label={`${label} to`}
        value={to}
        min={from || undefined}
        onChange={(event) => onTo(event.target.value)}
        className={DATE_CLASS}
      />
    </div>
  </div>
)

DateRangeFilter.propTypes = {
  label: PropTypes.string.isRequired,
  from: PropTypes.string.isRequired,
  to: PropTypes.string.isRequired,
  onFrom: PropTypes.func.isRequired,
  onTo: PropTypes.func.isRequired,
}

export const FilterPanel = ({ count, onClear, notes, children }) => {
  const [open, setOpen] = useState(false)
  const label = `Filters${count ? ` (${count})` : ''}`
  return (
    <div className='mx-2 mt-3 md:mx-5'>
      <button
        type='button'
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className='flex w-full items-center justify-between rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium md:hidden'
      >
        {open ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
        <span aria-hidden='true'>{open ? '▲' : '▼'}</span>
      </button>
      <div
        className={`${open ? 'block' : 'hidden'} mt-2 rounded-md border border-gray-200 bg-gray-50 p-3 md:mt-0 md:block`}
      >
        <div className='flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end'>
          {children}
          <button
            type='button'
            onClick={onClear}
            disabled={count === 0}
            className='w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm hover:bg-gray-100 disabled:opacity-50 sm:w-auto'
          >
            Clear filters{count ? ` (${count})` : ''}
          </button>
        </div>
        {notes.map((note) => (
          <p key={note} className='mt-2 text-sm text-amber-700'>
            {note}
          </p>
        ))}
      </div>
    </div>
  )
}

FilterPanel.propTypes = {
  count: PropTypes.number.isRequired,
  onClear: PropTypes.func.isRequired,
  notes: PropTypes.arrayOf(PropTypes.string),
  children: PropTypes.node.isRequired,
}

FilterPanel.defaultProps = { notes: [] }
