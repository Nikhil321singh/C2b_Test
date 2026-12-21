import { useEffect, useMemo, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { BeatLoader } from 'react-spinners'
import { FaAngleDown } from 'react-icons/fa6'
import {
  CHART_GROUPS,
  CHART_MEASURES,
  EMPTY_COLOR,
  OTHERS_COLOR,
  SERIES_COLORS,
  SHADOW,
  STATUS_COLORS,
  formatCount,
  formatPrice,
  formatPriceShort,
  formatWeight,
} from './constants'
import { errorMessage, fetchLogisticsSummary, isCancelled } from './warehouseApi'

/* -------------------------------- helpers -------------------------------- */

const MEASURE_FIELD = { items: 'count', amount: 'amount', weight: 'weight' }

const formatMeasure = (measure, value) => {
  if (measure === 'amount') {
    return formatPrice(value)
  }
  if (measure === 'weight') {
    return formatWeight(value)
  }
  return `${formatCount(value)} item${value === 1 ? '' : 's'}`
}

// "Others" tooltip: what the folded slices are.
const OTHERS_NOUN = { company: 'companies', storeLocation: 'locations', courier: 'couriers' }

const CENTRE_CAPTION = { items: 'items', amount: 'total amount', weight: 'total weight' }

const centreValue = (measure, value) => {
  if (measure === 'amount') {
    return formatPriceShort(value)
  }
  if (measure === 'weight') {
    return formatWeight(value)
  }
  return formatCount(value)
}

const sliceColor = (groupBy, slice, index) => {
  if (slice.others) {
    return OTHERS_COLOR
  }
  if (groupBy === 'status') {
    return STATUS_COLORS[slice.key] || OTHERS_COLOR
  }
  return SERIES_COLORS[index % SERIES_COLORS.length]
}

const isSelected = (selection, groupBy, slice) =>
  Boolean(selection) && selection.groupBy === groupBy && selection.key === slice.key

// Donut geometry (SVG units). Labels sit just outside the ring.
const R_OUTER = 86
const R_INNER = 56
const R_GROW = 6
const R_LABEL = 100
const VIEW = 128
const MIN_LABEL_PCT = 3

const point = (r, angle) => [r * Math.sin(angle), -r * Math.cos(angle)]

const arcPath = (start, end, rOuter, rInner) => {
  // A full ring is drawn as two halves: one SVG arc cannot close on itself.
  if (end - start >= Math.PI * 2 - 1e-6) {
    const mid = start + Math.PI
    return `${arcPath(start, mid, rOuter, rInner)} ${arcPath(mid, start + Math.PI * 2, rOuter, rInner)}`
  }
  const large = end - start > Math.PI ? 1 : 0
  const [x0, y0] = point(rOuter, start)
  const [x1, y1] = point(rOuter, end)
  const [x2, y2] = point(rInner, end)
  const [x3, y3] = point(rInner, start)
  return [
    `M${x0.toFixed(2)},${y0.toFixed(2)}`,
    `A${rOuter},${rOuter} 0 ${large} 1 ${x1.toFixed(2)},${y1.toFixed(2)}`,
    `L${x2.toFixed(2)},${y2.toFixed(2)}`,
    `A${rInner},${rInner} 0 ${large} 0 ${x3.toFixed(2)},${y3.toFixed(2)}`,
    'Z',
  ].join(' ')
}

// Angles for the slices that have a value; empty slices take no room.
const layoutSlices = (slices, field) => {
  const total = slices.reduce((sum, s) => sum + (s[field] || 0), 0)
  if (!(total > 0)) {
    return []
  }
  let angle = 0
  return slices
    .map((slice, index) => ({ slice, index }))
    .filter(({ slice }) => slice[field] > 0)
    .map(({ slice, index }) => {
      const start = angle
      angle += (slice[field] / total) * Math.PI * 2
      return { slice, index, start, end: angle, mid: (start + angle) / 2 }
    })
}

// Percentage labels for slices of 3% or more, skipping one that would touch
// the label before it.
const visibleLabels = (arcs) => {
  const shown = []
  let lastAngle = -Infinity
  arcs.forEach((arc) => {
    if (arc.slice.percentage < MIN_LABEL_PCT) {
      return
    }
    if (arc.mid - lastAngle < 0.3) {
      return
    }
    shown.push(arc)
    lastAngle = arc.mid
  })
  // The last label can also meet the first one across the top.
  if (shown.length > 1 && shown[0].mid + Math.PI * 2 - shown.at(-1).mid < 0.3) {
    shown.pop()
  }
  return shown
}

const readStored = (key, fallback) => {
  try {
    return localStorage.getItem(key) ?? fallback
  } catch {
    return fallback
  }
}

/* ------------------------------- controls -------------------------------- */

const SEGMENT = 'px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md whitespace-nowrap transition-colors'

// On phones the buttons sit in an even grid; from tablets up, in one row.
const GRID_COLS = { 3: 'grid-cols-3', 4: 'grid-cols-2' }

const Segmented = ({ label, options, value, onChange }) => (
  <div className='flex flex-col gap-1 min-w-0 w-full sm:w-auto'>
    <span className='text-xs font-semibold text-gray-600'>{label}</span>
    <div
      role='radiogroup'
      aria-label={label}
      className={`grid ${GRID_COLS[options.length] || 'grid-cols-2'} sm:inline-flex gap-1 rounded-lg bg-gray-100 p-1`}
    >
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type='button'
            role='radio'
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={`${SEGMENT} ${active ? 'bg-white text-primary shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  </div>
)

Segmented.propTypes = {
  label: PropTypes.string.isRequired,
  options: PropTypes.arrayOf(PropTypes.shape({ value: PropTypes.string, label: PropTypes.string })).isRequired,
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
}

const Figure = ({ label, value, className = '' }) => (
  <div className={`rounded-lg border border-gray-200 bg-white px-3 py-2 min-w-0 ${className}`}>
    <p className='text-xs text-gray-500'>{label}</p>
    <p className='text-base md:text-lg font-semibold text-gray-800 truncate' title={value}>
      {value}
    </p>
  </div>
)

Figure.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.string.isRequired,
  className: PropTypes.string,
}

/* --------------------------------- donut --------------------------------- */

const Tooltip = ({ tip, data }) => {
  if (!tip) {
    return null
  }
  const { slice } = tip
  return (
    <div
      role='tooltip'
      className='pointer-events-none absolute z-10 w-max max-w-[220px] rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs shadow-lg'
      style={{ left: tip.x, top: tip.y, transform: 'translate(-50%, calc(-100% - 12px))' }}
    >
      <p className='font-semibold text-gray-800 text-sm'>
        {slice.label}
        {slice.detail ? <span className='font-normal text-gray-500'> · {slice.detail}</span> : null}
      </p>
      {slice.others && (
        <p className='text-gray-500'>
          {slice.groupCount} more {OTHERS_NOUN[data.groupBy]}
        </p>
      )}
      <dl className='mt-1 grid grid-cols-[auto_auto] gap-x-3 gap-y-0.5 text-gray-700'>
        <dt>Items</dt>
        <dd className='text-right font-medium'>{formatCount(slice.count)}</dd>
        <dt>Amount</dt>
        <dd className='text-right font-medium'>{formatPrice(slice.amount)}</dd>
        <dt>Weight</dt>
        <dd className='text-right font-medium'>{formatWeight(slice.weight)}</dd>
        <dt>Share</dt>
        <dd className='text-right font-medium'>{slice.percentage}%</dd>
      </dl>
    </div>
  )
}

Tooltip.propTypes = {
  tip: PropTypes.shape({ x: PropTypes.number, y: PropTypes.number, slice: PropTypes.object }),
  data: PropTypes.shape({ groupBy: PropTypes.string }).isRequired,
}

const sliceName = (slice, measure) =>
  `${slice.label}${slice.detail ? ` (${slice.detail})` : ''}: ${formatMeasure(measure, slice[MEASURE_FIELD[measure]])}, ${slice.percentage}%`

const Donut = ({ data, selection, onPick, hoverKey, setHoverKey }) => {
  const wrapRef = useRef(null)
  const [tip, setTip] = useState(null)
  const field = MEASURE_FIELD[data.measure]
  const arcs = useMemo(() => layoutSlices(data.slices, field), [data, field])
  const labels = useMemo(() => visibleLabels(arcs), [arcs])
  const hasSelection = Boolean(selection) && selection.groupBy === data.groupBy

  const showTip = (event, arc) => {
    const box = wrapRef.current?.getBoundingClientRect()
    if (!box) {
      return
    }
    let x
    let y
    if (event?.clientX !== undefined && event.type.startsWith('mouse')) {
      x = event.clientX - box.left
      y = event.clientY - box.top
    } else {
      // Keyboard focus: point at the slice itself.
      const scale = box.width / (VIEW * 2)
      const [px, py] = point(R_OUTER, arc.mid)
      x = box.width / 2 + px * scale
      y = box.height / 2 + py * scale
    }
    setHoverKey(arc.slice.key)
    setTip({ x, y, slice: arc.slice })
  }
  const hideTip = () => {
    setHoverKey(null)
    setTip(null)
  }

  return (
    <div ref={wrapRef} className='relative mx-auto w-full max-w-[280px] aspect-square'>
      <svg
        viewBox={`${-VIEW} ${-VIEW} ${VIEW * 2} ${VIEW * 2}`}
        className='wh-chart-in h-full w-full overflow-visible'
        role='group'
        aria-label={`${CHART_GROUPS.find((g) => g.value === data.groupBy)?.label} chart`}
        key={`${data.groupBy}-${data.measure}`}
      >
        {arcs.length === 0 && (
          <circle r={(R_OUTER + R_INNER) / 2} fill='none' stroke={EMPTY_COLOR} strokeWidth={R_OUTER - R_INNER} />
        )}
        {arcs.map((arc) => {
          const active = hoverKey === arc.slice.key || isSelected(selection, data.groupBy, arc.slice)
          const faded = hasSelection && !isSelected(selection, data.groupBy, arc.slice)
          return (
            <path
              key={arc.slice.key}
              d={arcPath(arc.start, arc.end, active ? R_OUTER + R_GROW : R_OUTER, R_INNER)}
              fill={sliceColor(data.groupBy, arc.slice, arc.index)}
              stroke='#ffffff'
              strokeWidth={2}
              strokeLinejoin='round'
              opacity={faded ? 0.3 : 1}
              tabIndex={0}
              role='button'
              aria-pressed={isSelected(selection, data.groupBy, arc.slice)}
              aria-label={sliceName(arc.slice, data.measure)}
              className='cursor-pointer outline-none transition-opacity duration-200 focus-visible:[stroke:#191919] focus-visible:[stroke-width:3]'
              onMouseMove={(e) => showTip(e, arc)}
              onMouseLeave={hideTip}
              onFocus={(e) => showTip(e, arc)}
              onBlur={hideTip}
              onClick={() => onPick(arc.slice)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onPick(arc.slice)
                }
              }}
            />
          )
        })}
        {labels.map((arc) => {
          const [x, y] = point(R_LABEL + (hoverKey === arc.slice.key ? R_GROW : 0), arc.mid)
          const anchor = Math.abs(x) < 8 ? 'middle' : x > 0 ? 'start' : 'end'
          return (
            <text
              key={`label-${arc.slice.key}`}
              x={x}
              y={y}
              dy='0.35em'
              textAnchor={anchor}
              className='pointer-events-none fill-gray-600 text-[10px] font-medium'
              aria-hidden='true'
            >
              {arc.slice.percentage}%
            </text>
          )
        })}
        <text y={-4} textAnchor='middle' className='fill-gray-800 text-[19px] font-bold' aria-hidden='true'>
          {centreValue(data.measure, data.totals[data.measure])}
        </text>
        <text y={15} textAnchor='middle' className='fill-gray-500 text-[10px]' aria-hidden='true'>
          {CENTRE_CAPTION[data.measure]}
        </text>
      </svg>
      <Tooltip tip={tip} data={data} />
    </div>
  )
}

Donut.propTypes = {
  data: PropTypes.shape({
    groupBy: PropTypes.string,
    measure: PropTypes.string,
    slices: PropTypes.array,
    totals: PropTypes.object,
  }).isRequired,
  selection: PropTypes.object,
  onPick: PropTypes.func.isRequired,
  hoverKey: PropTypes.string,
  setHoverKey: PropTypes.func.isRequired,
}

/* --------------------------- legend and table ---------------------------- */

const Swatch = ({ color, empty }) => (
  <span
    aria-hidden='true'
    className='inline-block h-3 w-3 shrink-0 rounded-sm'
    style={empty ? { border: `2px solid ${EMPTY_COLOR}` } : { backgroundColor: color }}
  />
)

Swatch.propTypes = { color: PropTypes.string, empty: PropTypes.bool }

const Legend = ({ data, selection, onPick, hoverKey, setHoverKey }) => {
  const field = MEASURE_FIELD[data.measure]
  return (
    <ul className='flex flex-col gap-0.5' aria-label='Chart legend'>
      {data.slices.map((slice, index) => {
        const value = slice[field]
        const empty = !(value > 0)
        const selected = isSelected(selection, data.groupBy, slice)
        const faded = Boolean(selection) && selection.groupBy === data.groupBy && !selected
        return (
          <li key={slice.key}>
            <button
              type='button'
              aria-pressed={selected}
              disabled={slice.count === 0}
              onClick={() => onPick(slice)}
              onMouseEnter={() => setHoverKey(slice.key)}
              onMouseLeave={() => setHoverKey(null)}
              title={slice.count === 0 ? 'No items' : 'Show these items in the table'}
              className={[
                'w-full grid grid-cols-[auto_minmax(0,1fr)_auto_3.5rem] items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm',
                'transition-colors disabled:cursor-default',
                selected ? 'bg-rose-50 ring-1 ring-primary' : 'hover:bg-gray-50',
                hoverKey === slice.key && !selected ? 'bg-gray-50' : '',
                faded ? 'opacity-50' : '',
                empty ? 'text-gray-400' : 'text-gray-700',
              ].join(' ')}
            >
              <Swatch color={sliceColor(data.groupBy, slice, index)} empty={empty} />
              <span className='truncate' title={slice.detail ? `${slice.label} · ${slice.detail}` : slice.label}>
                {slice.label}
                {slice.detail ? <span className='text-xs text-gray-400'> · {slice.detail}</span> : null}
              </span>
              <span className='text-right tabular-nums whitespace-nowrap'>
                {data.measure === 'items' ? formatCount(value) : formatMeasure(data.measure, value)}
                {data.measure !== 'items' && (
                  <span className='block text-xs text-gray-400'>{formatMeasure('items', slice.count)}</span>
                )}
              </span>
              <span className='text-right tabular-nums font-semibold'>{slice.percentage}%</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

Legend.propTypes = {
  data: PropTypes.shape({ groupBy: PropTypes.string, measure: PropTypes.string, slices: PropTypes.array }).isRequired,
  selection: PropTypes.object,
  onPick: PropTypes.func.isRequired,
  hoverKey: PropTypes.string,
  setHoverKey: PropTypes.func.isRequired,
}

// The chart's figures as a table: for screen readers, and on request.
const DataTable = ({ data, className }) => (
  <table className={className}>
    <caption className='sr-only'>
      Warehouse items by {CHART_GROUPS.find((g) => g.value === data.groupBy)?.label}
    </caption>
    <thead>
      <tr className='text-xs text-gray-500 border-b border-gray-200'>
        <th scope='col' className='py-1.5 pr-2 text-left font-semibold'>
          {CHART_GROUPS.find((g) => g.value === data.groupBy)?.label}
        </th>
        <th scope='col' className='py-1.5 px-2 text-right font-semibold'>Items</th>
        <th scope='col' className='py-1.5 px-2 text-right font-semibold'>Amount</th>
        <th scope='col' className='py-1.5 px-2 text-right font-semibold'>Weight</th>
        <th scope='col' className='py-1.5 pl-2 text-right font-semibold'>Share</th>
      </tr>
    </thead>
    <tbody>
      {data.slices.map((slice) => (
        <tr key={slice.key} className='border-b border-gray-100 text-sm text-gray-700'>
          <th scope='row' className='py-1.5 pr-2 text-left font-normal'>
            {slice.label}
            {slice.detail ? <span className='text-xs text-gray-400'> · {slice.detail}</span> : null}
          </th>
          <td className='py-1.5 px-2 text-right tabular-nums'>{formatCount(slice.count)}</td>
          <td className='py-1.5 px-2 text-right tabular-nums'>{formatPrice(slice.amount)}</td>
          <td className='py-1.5 px-2 text-right tabular-nums'>{formatWeight(slice.weight)}</td>
          <td className='py-1.5 pl-2 text-right tabular-nums'>{slice.percentage}%</td>
        </tr>
      ))}
    </tbody>
    <tfoot>
      <tr className='text-sm font-semibold text-gray-800'>
        <th scope='row' className='py-1.5 pr-2 text-left'>Total</th>
        <td className='py-1.5 px-2 text-right tabular-nums'>{formatCount(data.totals.items)}</td>
        <td className='py-1.5 px-2 text-right tabular-nums'>{formatPrice(data.totals.amount)}</td>
        <td className='py-1.5 px-2 text-right tabular-nums'>{formatWeight(data.totals.weight)}</td>
        <td className='py-1.5 pl-2 text-right tabular-nums'>{data.totals.items ? '100%' : '0%'}</td>
      </tr>
    </tfoot>
  </table>
)

DataTable.propTypes = {
  data: PropTypes.shape({ groupBy: PropTypes.string, slices: PropTypes.array, totals: PropTypes.object }).isRequired,
  className: PropTypes.string,
}

/* ------------------------------- section --------------------------------- */

const COLLAPSED_KEY = 'warehouseChartCollapsed'
const VIEW_BUTTON = 'text-xs font-medium text-primary hover:underline'

// The chart's own animation; nothing moves for users who ask for less motion.
const CHART_STYLE = `
@keyframes whChartIn { from { opacity: 0; transform: scale(0.96); } to { opacity: 1; transform: scale(1); } }
.wh-chart-in { animation: whChartIn 260ms ease-out; transform-origin: center; }
@media (prefers-reduced-motion: reduce) { .wh-chart-in { animation: none; } }
`

const ChartBody = ({ state, data, selection, onPick, hoverKey, setHoverKey, showTable, onRetry }) => {
  if (state.error) {
    return (
      <div className='py-10 text-center text-sm text-red-600'>
        {state.error}{' '}
        <button type='button' onClick={onRetry} className='underline font-medium'>
          Try again
        </button>
      </div>
    )
  }
  if (!data) {
    return (
      <div className='flex h-64 items-center justify-center'>
        <BeatLoader color='var(--primary-color)' />
      </div>
    )
  }
  if (data.totals.items === 0) {
    return (
      <p className='py-10 text-center text-sm text-gray-500'>
        No matching items for the selected filters.
      </p>
    )
  }
  if (showTable) {
    return (
      <div className='overflow-x-auto'>
        <DataTable data={data} className='w-full min-w-[480px]' />
      </div>
    )
  }
  return (
    <div className={`grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] gap-4 lg:gap-6 items-start transition-opacity ${state.loading ? 'opacity-60' : ''}`}>
      <div className='flex flex-col items-center gap-1'>
        <Donut data={data} selection={selection} onPick={onPick} hoverKey={hoverKey} setHoverKey={setHoverKey} />
        <p className='text-xs text-gray-500 text-center'>Click a slice or a legend row to list those items below.</p>
      </div>
      <div className='flex flex-col gap-3 min-w-0'>
        <div className='grid grid-cols-2 sm:grid-cols-3 gap-2'>
          <Figure label='Total items' value={formatCount(data.totals.items)} />
          <Figure label='Total weight' value={formatWeight(data.totals.weight)} className='sm:order-last' />
          <Figure label='Total amount' value={formatPrice(data.totals.amount)} className='col-span-2 sm:col-span-1' />
        </div>
        <Legend data={data} selection={selection} onPick={onPick} hoverKey={hoverKey} setHoverKey={setHoverKey} />
      </div>
      <DataTable data={data} className='sr-only' />
    </div>
  )
}

ChartBody.propTypes = {
  state: PropTypes.shape({ loading: PropTypes.bool, error: PropTypes.string }).isRequired,
  data: PropTypes.object,
  selection: PropTypes.object,
  onPick: PropTypes.func.isRequired,
  hoverKey: PropTypes.string,
  setHoverKey: PropTypes.func.isRequired,
  showTable: PropTypes.bool.isRequired,
  onRetry: PropTypes.func.isRequired,
}

/**
 * Pie chart of the Warehouse items under the page filters. Clicking a slice
 * (or its legend row) hands the slice to the page, which filters the table;
 * clicking it again clears it.
 */
const WarehousePieChart = ({ filters, refreshToken, selection, onSelect, onTotals }) => {
  const [groupBy, setGroupBy] = useState('status')
  const [measure, setMeasure] = useState('items')
  const [collapsed, setCollapsed] = useState(() => readStored(COLLAPSED_KEY, '0') === '1')
  const [showTable, setShowTable] = useState(false)
  const [data, setData] = useState(null)
  const [state, setState] = useState({ loading: false, error: '' })
  const [hoverKey, setHoverKey] = useState(null)
  const [retry, setRetry] = useState(0)

  const queryKey = JSON.stringify({ ...filters, groupBy, measure })

  // A newer query cancels the older one so a slow answer cannot win.
  useEffect(() => {
    if (collapsed) {
      return undefined
    }
    const controller = new AbortController()
    setState({ loading: true, error: '' })
    fetchLogisticsSummary(JSON.parse(queryKey), controller.signal)
      .then((result) => {
        setData(result)
        setState({ loading: false, error: '' })
      })
      .catch((err) => {
        if (!isCancelled(err)) {
          setState({ loading: false, error: errorMessage(err, 'Could not load the chart.') })
        }
      })
    return () => controller.abort()
  }, [queryKey, refreshToken, retry, collapsed])

  // The page shows "x of y items" while a slice filters the table.
  useEffect(() => {
    onTotals?.(data && !state.loading ? data.totals : null)
  }, [data, state.loading, onTotals])

  // A picked slice that is no longer in the chart (data or measure changed)
  // stops filtering the table.
  useEffect(() => {
    if (!data || !selection || selection.groupBy !== data.groupBy || state.loading) {
      return
    }
    const still = selection.others
      ? JSON.stringify(data.topKeys) === JSON.stringify(selection.keys) && data.slices.some((s) => s.others)
      : data.slices.some((s) => s.key === selection.key && s.count > 0)
    if (!still) {
      onSelect(null)
    }
  }, [data, selection, state.loading, onSelect])

  const pick = (slice) => {
    if (!data || slice.count === 0) {
      return
    }
    if (isSelected(selection, data.groupBy, slice)) {
      onSelect(null)
      return
    }
    onSelect({
      groupBy: data.groupBy,
      key: slice.key,
      keys: slice.others ? data.topKeys : [slice.key],
      others: Boolean(slice.others),
      label: slice.detail ? `${slice.label} · ${slice.detail}` : slice.label,
      groupLabel: CHART_GROUPS.find((g) => g.value === data.groupBy)?.label,
      count: slice.count,
    })
  }

  const changeGroup = (value) => {
    if (value !== groupBy) {
      setGroupBy(value)
      if (selection) {
        onSelect(null)
      }
    }
  }

  const toggleCollapsed = () => {
    const next = !collapsed
    setCollapsed(next)
    try {
      localStorage.setItem(COLLAPSED_KEY, next ? '1' : '0')
    } catch {
      // Private mode: the choice just lasts for this visit.
    }
  }

  // Only show figures that belong to the current grouping and measure.
  const shown = data && data.groupBy === groupBy && data.measure === measure ? data : null
  const showStale = !shown && data && state.loading

  return (
    <section className={`bg-white rounded-lg p-3 md:p-4 mb-4 ${SHADOW}`} aria-labelledby='wh-chart-title'>
      <style>{CHART_STYLE}</style>
      <div className='flex items-center justify-between gap-3'>
        <h2 id='wh-chart-title' className='text-base md:text-lg font-semibold text-gray-800'>
          Overview
        </h2>
        <div className='flex items-center gap-3'>
          {!collapsed && shown && shown.totals.items > 0 && (
            <button type='button' className={VIEW_BUTTON} onClick={() => setShowTable((v) => !v)}>
              {showTable ? 'Show chart' : 'Show as table'}
            </button>
          )}
          <button
            type='button'
            onClick={toggleCollapsed}
            aria-expanded={!collapsed}
            aria-controls='wh-chart-body'
            className='flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900'
          >
            {collapsed ? 'Show chart' : 'Hide'}
            <FaAngleDown className={`transition-transform ${collapsed ? '' : 'rotate-180'}`} />
          </button>
        </div>
      </div>

      {!collapsed && (
        <div id='wh-chart-body' className='mt-3 flex flex-col gap-4'>
          <div className='flex flex-wrap gap-x-6 gap-y-3'>
            <Segmented label='Group by' options={CHART_GROUPS} value={groupBy} onChange={changeGroup} />
            <Segmented label='Measure' options={CHART_MEASURES} value={measure} onChange={setMeasure} />
          </div>
          <ChartBody
            state={state}
            data={shown || (showStale ? data : null)}
            selection={selection}
            onPick={pick}
            hoverKey={hoverKey}
            setHoverKey={setHoverKey}
            showTable={showTable}
            onRetry={() => setRetry((n) => n + 1)}
          />
        </div>
      )}
    </section>
  )
}

WarehousePieChart.propTypes = {
  filters: PropTypes.object.isRequired,
  refreshToken: PropTypes.number.isRequired,
  selection: PropTypes.shape({
    groupBy: PropTypes.string,
    key: PropTypes.string,
    keys: PropTypes.arrayOf(PropTypes.string),
    others: PropTypes.bool,
    label: PropTypes.string,
    count: PropTypes.number,
  }),
  onSelect: PropTypes.func.isRequired,
  onTotals: PropTypes.func,
}

export default WarehousePieChart
