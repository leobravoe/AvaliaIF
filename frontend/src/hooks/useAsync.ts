import { type DependencyList, useCallback, useEffect, useState } from 'react'

interface AsyncState<T> {
  data: T | undefined
  error: string | null
  loading: boolean
  reload: () => Promise<void>
}

const messageOf = (cause: unknown): string => {
  const code = (cause as { code?: string }).code
  if (code === 'permission-denied') return 'Acesso negado. Você não tem permissão para estes dados ou a operação não é permitida neste momento.'
  if (code === 'unavailable') return 'Sem conexão com o servidor. Verifique a internet e tente novamente.'
  if (code === 'resource-exhausted') return 'A cota gratuita do Firebase foi atingida. Seus dados digitados foram mantidos; tente mais tarde.'
  if (cause instanceof Error) {
    const details = (cause as { details?: unknown }).details
    return Array.isArray(details) && details.length ? `${cause.message} ${details.join(' ')}` : cause.message
  }
  return 'Erro inesperado.'
}

const useAsync = <T,>(load: () => Promise<T>, deps: DependencyList): AsyncState<T> => {
  const [data, setData] = useState<T>()
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(load, deps)
  const reload = useCallback(async () => {
    setLoading(true)
    try {
      setData(await run())
      setError(null)
    } catch (cause) {
      setError(messageOf(cause))
    } finally {
      setLoading(false)
    }
  }, [run])
  useEffect(() => {
    void reload()
  }, [reload])
  return { data, error, loading, reload }
}

/** Executa uma ação com estado de ocupado e mensagem de erro legível. */
const useAction = () => {
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const run = useCallback(async (key: string, action: () => Promise<unknown>, success?: string) => {
    setBusy(key)
    setError(null)
    setNotice(null)
    try {
      await action()
      if (success) setNotice(success)
      return true
    } catch (cause) {
      setError(messageOf(cause))
      return false
    } finally {
      setBusy(null)
    }
  }, [])
  return { busy, error, notice, run, setError, setNotice }
}

export { useAsync, useAction, messageOf }
