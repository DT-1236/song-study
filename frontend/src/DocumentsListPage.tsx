import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { fetchDocuments } from './api'
import type { SortDir, SortField } from './api'
import { LoadingNote } from './LoadingNote'
import { ReadinessMeter } from './ReadinessMeter'
import { useTabs } from './TabsContext'
import { useApiResource } from './useApiResource'

const PAGE_SIZE = 20

const COLUMNS: { field: SortField; label: string; hideNarrow?: boolean }[] = [
  { field: 'id', label: 'ID', hideNarrow: true },
  { field: 'title', label: 'Title' },
  {
    field: 'youtube_video_id',
    label: 'YouTube Video ID',
    hideNarrow: true,
  },
  { field: 'created_at', label: 'Created At' },
  { field: 'readiness', label: 'Readiness' },
]

export function DocumentsListPage() {
  const { openIds, processingIds } = useTabs()
  const navigate = useNavigate()

  const [page, setPage] = useState(1)
  const [sortBy, setSortBy] = useState<SortField>('created_at')
  const [sortDir, setSortDir] = useState<SortDir>('desc')

  const fetchFn = useCallback(
    () => fetchDocuments({ page, pageSize: PAGE_SIZE, sortBy, sortDir }),
    [page, sortBy, sortDir],
  )
  const { data, loading, error } = useApiResource(
    fetchFn,
    [page, sortBy, sortDir],
    'Failed to load documents.',
  )
  const items = data?.items ?? []
  const total = data?.total ?? 0

  function handleSort(field: SortField) {
    if (field === sortBy) {
      setSortDir((dir) => (dir === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortBy(field)
      setSortDir('asc')
    }
    setPage(1)
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const columnCount = COLUMNS.length + 1

  return (
    <div className="documents-list">
      <h1>Existing Documents</h1>

      {error && <p className="form-error">{error}</p>}

      <table aria-busy={loading}>
        <thead>
          <tr>
            <th aria-label="Open in a tab" />
            {COLUMNS.map(({ field, label, hideNarrow }) => (
              <th
                key={field}
                className={hideNarrow ? 'hide-narrow' : undefined}
              >
                <button
                  type="button"
                  className="sort-button"
                  onClick={() => handleSort(field)}
                >
                  {label}
                  {sortBy === field ? (sortDir === 'asc' ? ' ▲' : ' ▼') : ''}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading && data === null && (
            <tr>
              <td colSpan={columnCount}>
                <LoadingNote label="Loading documents…" />
              </td>
            </tr>
          )}
          {!loading && !error && items.length === 0 && (
            <tr>
              <td colSpan={columnCount} className="empty-state">
                No documents yet.
              </td>
            </tr>
          )}
          {items.map((doc) => (
            <tr
              key={doc.id}
              className="clickable-row"
              onClick={() => navigate(`/documents/${doc.id}`)}
            >
              <td className="tab-indicator">
                {processingIds.has(doc.id) ? (
                  <span
                    className="spinner"
                    aria-label="Processing"
                    title="Processing…"
                  />
                ) : openIds.has(doc.id) ? (
                  '👁'
                ) : (
                  ''
                )}
              </td>
              <td className="hide-narrow">{doc.id}</td>
              <td>{doc.title}</td>
              <td className="hide-narrow">{doc.youtube_video_id ?? '—'}</td>
              <td>
                {new Date(doc.created_at).toLocaleDateString()}
                <span className="hide-narrow">
                  {' '}
                  {new Date(doc.created_at).toLocaleTimeString()}
                </span>
              </td>
              <td>
                <ReadinessMeter readiness={doc.readiness} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="pagination">
        <button
          type="button"
          disabled={loading || page <= 1}
          onClick={() => setPage((p) => p - 1)}
        >
          Previous
        </button>
        <span>
          {/* Until the first page arrives, the total isn't known yet. */}
          {data === null
            ? `Page ${page}`
            : `Page ${page} of ${totalPages} (${total} total)`}
        </span>
        <button
          type="button"
          disabled={loading || page >= totalPages}
          onClick={() => setPage((p) => p + 1)}
        >
          Next
        </button>
      </div>
    </div>
  )
}
