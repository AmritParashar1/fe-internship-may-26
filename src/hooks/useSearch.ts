import { useEffect, useRef, useState } from 'react'
import { searchItems } from '../services/mockApi'
import type { Item } from '../types'
import { useDebounce } from './useDebounce'

export interface UseSearchReturn {
  query: string
  setQuery: (q: string) => void
  results: Item[]
  isLoading: boolean
  error: string | null
}

export function useSearch(): UseSearchReturn {
  // ── Read initial query from the URL (?q=...) for URL-persistence bonus ──
  const [query, setQueryState] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search)
    return params.get('q') ?? ''
  })
  const [results, setResults] = useState<Item[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // ── URL persistence (bonus) ──────────────────────────────────────────────
  // Keep ?q= in sync with the query state without triggering a page reload.
  const setQuery = (q: string) => {
    setQueryState(q)
    const url = new URL(window.location.href)
    if (q) {
      url.searchParams.set('q', q)
    } else {
      url.searchParams.delete('q')
    }
    window.history.replaceState(null, '', url.toString())
  }

  // ── 300 ms debounce via reusable hook (bonus) ────────────────────────────
  const debouncedQuery = useDebounce(query, 300)

  // ── Incrementing request counter for stale-response prevention ───────────
  // Each time we fire a new request we increment this ref. The async callback
  // captures the counter value at the time it was launched. If a later request
  // has already incremented the counter by the time the callback runs, the
  // response is stale and is silently discarded.
  const requestIdRef = useRef(0)

  // ── Track whether the hook is still mounted ──────────────────────────────
  // Prevents setState calls after unmount.
  const mountedRef = useRef(true)
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  // ── Main search effect ───────────────────────────────────────────────────
  useEffect(() => {
    // Capture the request ID for this particular invocation.
    const thisRequestId = ++requestIdRef.current

    setIsLoading(true)
    setError(null)

    searchItems(debouncedQuery)
      .then((items) => {
        // Discard the response if a newer request has already been issued
        // or the component has unmounted.
        if (!mountedRef.current || thisRequestId !== requestIdRef.current) {
          return
        }
        setResults(items)
        setIsLoading(false)
      })
      .catch((err: unknown) => {
        if (!mountedRef.current || thisRequestId !== requestIdRef.current) {
          return
        }
        setError(err instanceof Error ? err.message : 'Something went wrong.')
        setIsLoading(false)
      })
  }, [debouncedQuery])

  return { query, setQuery, results, isLoading, error }
}
