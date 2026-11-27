import { useEffect, useState } from 'react'

/**
 * Run an async loader and expose { data, loading, error, retry }.
 * Results are tagged with the deps they were loaded for, so a stale result
 * is never shown after the inputs change.
 */
export default function useAsync(loader, deps) {
  const [attempt, setAttempt] = useState(0)
  const key = JSON.stringify([...deps, attempt])
  const [result, setResult] = useState({ key: null })

  useEffect(() => {
    let live = true
    loader()
      .then((data) => live && setResult({ key, data, error: null }))
      .catch((error) => live && setResult({ key, data: undefined, error }))
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const current = result.key === key
  return {
    data: current ? result.data : undefined,
    error: current ? result.error : null,
    loading: !current,
    retry: () => setAttempt((n) => n + 1),
  }
}
