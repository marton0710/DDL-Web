import { useEffect, useState } from 'react'

export function useCurrentTime() {
  const [now, setNow] = useState(Date.now)

  useEffect(() => {
    const update = () => setNow(Date.now())
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') update()
    }
    const timer = window.setInterval(update, 30_000)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [])

  return now
}
