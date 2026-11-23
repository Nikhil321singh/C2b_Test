import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { FiEdit2 } from 'react-icons/fi'
import toast from 'react-hot-toast'
import ModelFormModal from './ModelFormModal'
import ModelManagementShell from './components/ModelManagementShell'
import ModelManagementModal from './ModelManagementModal'
import { BTN_PRIMARY, CARD, INPUT, LABEL, SHADOW, TD, TH } from './constants'
import useDebounce from '../../hooks/useDebounce'
import {
  getAdminModels,
  getBrands,
  getCategories,
} from '../../services/modelManagementService'

const PAGE_LIMIT = 10

const ModelList = () => {
  const { category, brandId } = useParams()
  const [categoryName, setCategoryName] = useState(category)
  const [brandName, setBrandName] = useState('')
  const [rows, setRows] = useState([])
  const [seriesList, setSeriesList] = useState([])
  const [series, setSeries] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [selectedModel, setSelectedModel] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const debouncedSearch = useDebounce(search, 300)

  const fetchNames = useCallback(async () => {
    try {
      const [{ data: categoryResponse }, { data: brandResponse }] = await Promise.all([
        getCategories(),
        getBrands(category),
      ])
      setCategoryName(
        (categoryResponse.data || []).find((item) => item.categoryCode === category)?.categoryName || category,
      )
      setBrandName((brandResponse.data || []).find((item) => item._id === brandId)?.name || '')
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Failed to load brand details')
    }
  }, [category, brandId])

  useEffect(() => {
    fetchNames()
  }, [fetchNames])

  const fetchModels = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await getAdminModels({
        brandId,
        type: category,
        search: debouncedSearch,
        series,
        page,
        limit: PAGE_LIMIT,
      })
      setRows(data.data || [])
      setSeriesList((data.seriesList || []).filter((item) => item.seriesKey))
      setTotalPages(data.totalPages || 1)
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Failed to fetch models')
    } finally {
      setLoading(false)
    }
  }, [brandId, category, debouncedSearch, series, page])

  useEffect(() => {
    fetchModels()
  }, [fetchModels])

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, series])

  const seriesOptions = seriesList.map((item) => item.seriesKey)

  return (
    <ModelManagementShell
      title={`Models - ${brandName || 'Brand'}`}
      breadcrumb={[
        { label: 'Model Management', to: '/model-management' },
        { label: categoryName, to: `/model-management/${category}` },
        { label: brandName || 'Brand' },
      ]}
      backTo={`/model-management/${category}`}
      loading={loading}
    >
      <div className={`${CARD} mb-4 flex flex-wrap items-end justify-between gap-3 p-3 md:p-4`}>
        <div className='flex flex-wrap gap-3'>
          <div>
            <label className={`block ${LABEL}`}>Search model</label>
            <input
              type='search'
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder='Search model'
              className={`${INPUT} mt-1 w-56`}
            />
          </div>
          <div>
            <label className={`block ${LABEL}`}>Series</label>
            <select
              value={series}
              onChange={(event) => setSeries(event.target.value)}
              className={`${INPUT} mt-1 w-56`}
            >
              <option value=''>All</option>
              {seriesOptions.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
        </div>
        <button
          type='button'
          onClick={() => {
            setSelectedModel(null)
            setModalOpen(true)
          }}
          className={BTN_PRIMARY}
        >
          + Add Model
        </button>
      </div>

      <div className={`overflow-x-auto rounded-[0.55rem] border border-primary bg-white ${SHADOW}`}>
        <table className='w-full min-w-[1000px]'>
          <thead className='bg-primary text-white'>
            <tr>
              <th className={TH}>Sr No.</th>
              <th className={TH}>Image</th>
              <th className={TH}>Model Details</th>
              <th className={TH}>Brand</th>
              <th className={TH}>Series</th>
              <th className={TH}>Storage</th>
              <th className={TH}>RAM</th>
              <th className={TH}>Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan='8' className={`${TD} py-10 text-gray-500`}>
                  No models found
                </td>
              </tr>
            ) : (
              rows.map((row, index) => (
                <tr
                  key={`${row._id}-${row.variantId || index}`}
                  className='border-t bg-white hover:bg-rose-50 even:bg-gray-50'
                >
                  <td className={TD}>{(page - 1) * PAGE_LIMIT + index + 1}</td>
                  <td className={TD}>
                    {row.image ? (
                      <button type='button' onClick={() => setPreviewUrl(row.image)}>
                        <img
                          src={row.image}
                          alt={row.modelName}
                          className='mx-auto h-12 w-12 rounded-[0.55rem] border border-primary object-cover'
                        />
                      </button>
                    ) : (
                      '-'
                    )}
                  </td>
                  <td className={`${TD} font-medium`}>{row.modelName}</td>
                  <td className={TD}>{row.brand || brandName}</td>
                  <td className={TD}>{row.series || '-'}</td>
                  <td className={TD}>{row.storage || '-'}</td>
                  <td className={TD}>{row.RAM || '-'}</td>
                  <td className={TD}>
                    <button
                      type='button'
                      onClick={() => {
                        setSelectedModel(row)
                        setModalOpen(true)
                      }}
                      className='rounded-[0.55rem] border border-primary bg-white p-1.5 text-primary hover:bg-primary hover:text-white'
                      aria-label={`Edit ${row.modelName}`}
                    >
                      <FiEdit2 size={16} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className='mt-5 flex items-center justify-end gap-3'>
        <button
          type='button'
          onClick={() => setPage((current) => Math.max(1, current - 1))}
          disabled={page <= 1}
          className={`${BTN_PRIMARY} disabled:cursor-not-allowed disabled:bg-gray-400 disabled:text-gray-600 disabled:opacity-100`}
        >
          Previous
        </button>
        <span className='text-sm font-medium text-gray-600'>
          Page {page} of {totalPages}
        </span>
        <button
          type='button'
          onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
          disabled={page >= totalPages}
          className={`${BTN_PRIMARY} disabled:cursor-not-allowed disabled:bg-gray-400 disabled:text-gray-600 disabled:opacity-100`}
        >
          Next
        </button>
      </div>

      <ModelFormModal
        open={modalOpen}
        model={selectedModel}
        categoryCode={category}
        brandId={brandId}
        brandName={brandName || 'Brand'}
        seriesOptions={seriesOptions}
        onClose={() => setModalOpen(false)}
        onSuccess={fetchModels}
      />

      {previewUrl && (
        <ModelManagementModal title='Image Preview' onClose={() => setPreviewUrl('')}>
          <img src={previewUrl} alt='Model preview' className='mx-auto max-h-[70vh] max-w-full object-contain' />
        </ModelManagementModal>
      )}
    </ModelManagementShell>
  )
}

export default ModelList
