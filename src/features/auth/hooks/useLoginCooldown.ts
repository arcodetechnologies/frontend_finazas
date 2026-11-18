import { useCallback, useEffect, useState } from 'react'

export function useLoginCooldown() {
  const [deadline, setDeadline] = useState<number | null>(null)
  const [remainingSeconds, setRemainingSeconds] = useState(0)
  const start = useCallback((seconds: number) => {
    setDeadline(Date.now() + seconds * 1000)
    setRemainingSeconds(seconds)
  }, [])

  useEffect(() => {
    if (deadline === null) return
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
      setRemainingSeconds(remaining)
      if (remaining === 0) window.clearInterval(timer)
    }, 250)
    return () => window.clearInterval(timer)
  }, [deadline])

  return { remainingSeconds, start }
}
