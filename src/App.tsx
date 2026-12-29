import { MotionConfig } from 'motion/react'
import { useEffect, useRef, useState, type ComponentType } from 'react'
import { Icon } from './components/ui'
import { SyncBadge } from './components/SyncBadge'
import Browse from './screens/Browse'
import Help from './screens/Help'
import QuickAdd from './screens/QuickAdd'
import Record from './screens/Record'
import Settings from './screens/Settings'
import Stats from './screens/Stats'
import Today from './screens/Today'

const routes: { path: string; label: string; icon: string; screen: ComponentType }[] = [
  { path: '', label: 'Today', icon: 'today', screen: Today },
  { path: 'browse', label: 'Browse', icon: 'browse', screen: Browse },
  { path: 'add', label: 'Quick add', icon: 'add', screen: QuickAdd },
  { path: 'record', label: 'Record', icon: 'record', screen: Record },
  { path: 'stats', label: 'Stats', icon: 'stats', screen: Stats },
  { path: 'settings', label: 'Settings', icon: 'settings', screen: Settings },
  { path: 'help', label: 'Help', icon: 'help', screen: Help },
]

function useHashPath() {
  const read = () => location.hash.replace(/^#\/?/, '')
  const [path, setPath] = useState(read)
  useEffect(() => {
    const on = () => {
      setPath(read())
      window.scrollTo({ top: 0 })
    }
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  return path
}

export default function App() {
  const path = useHashPath()
  const route = routes.find((r) => r.path === path) ?? routes[0]
  const Screen = route.screen

  // Only the page area scrolls on desktop, so the sidebar stays put; start each page at the top
  const mainRef = useRef<HTMLElement>(null)
  useEffect(() => {
    mainRef.current?.scrollTo(0, 0)
    window.scrollTo(0, 0)
  }, [route])

  useEffect(() => {
    document.title = route.path ? `${route.label} · Cards` : 'Cards'
  }, [route])

  return (
    <MotionConfig reducedMotion="user">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-[12px] focus:bg-bg focus:p-3">
        Skip to content
      </a>
      <div className="flex min-h-dvh gap-4 p-0 lg:p-4">
        <div className="glass flex min-h-dvh w-full min-w-0 overflow-hidden lg:h-[calc(100dvh-2rem)] lg:min-h-0 lg:rounded-[28px]">
          {/* Sidebar on wide screens */}
          <nav aria-label="Main" className="hidden w-[220px] shrink-0 flex-col gap-1 border-r border-line p-4 lg:flex">
            <p className="m-0 mb-4 px-2 pt-1">
              <span lang="ar" className="logo-word text-[44px]">
                كروت
              </span>
              <span className="sr-only">Cards</span>
            </p>
            {routes.map((r) => {
              const on = r === route
              return (
                <a
                  key={r.path}
                  href={`#/${r.path}`}
                  aria-current={on ? 'page' : undefined}
                  className={`flex min-h-11 items-center gap-3 rounded-[12px] px-3 transition-[background-color,color] duration-150 ${on ? 'font-bold text-ink' : 'text-ink-soft hover:bg-ink/5 hover:text-ink'} ${r.path === 'settings' ? 'mt-auto' : ''}`}
                  style={on ? { background: 'linear-gradient(90deg, var(--tint-eg), transparent)', boxShadow: 'inset 3px 0 0 var(--color-eg)' } : undefined}
                >
                  <Icon name={r.icon} size={20} />
                  {r.label}
                </a>
              )
            })}
            <SyncBadge className="mt-2" />
          </nav>

          <main
            ref={mainRef}
            id="main"
            tabIndex={-1}
            className="flex min-w-0 flex-1 flex-col pb-24 outline-none lg:overflow-y-auto lg:overscroll-contain lg:pb-0 [&>*]:flex-1"
          >
            <Screen />
          </main>
        </div>
      </div>

      {/* Sync status on phones (the sidebar shows it on wide screens) */}
      <div className="fixed top-2 right-2 z-20 rounded-[12px] bg-bg/70 backdrop-blur-xl lg:hidden">
        <SyncBadge />
      </div>

      {/* Bottom tab bar on phones and small windows */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-20 flex justify-around border-t border-line bg-bg/85 px-1 pt-1 backdrop-blur-xl lg:hidden"
        style={{ paddingBottom: 'max(8px, env(safe-area-inset-bottom))' }}
      >
        {routes
          .filter((r) => r.path !== 'help')
          .map((r) => {
            const on = r === route
            return (
              <a
                key={r.path}
                href={`#/${r.path}`}
                aria-current={on ? 'page' : undefined}
                className={`flex min-h-14 min-w-11 flex-col items-center justify-center gap-0.5 rounded-[12px] px-1 text-[11px] ${on ? 'font-bold text-eg' : 'text-ink-soft'}`}
              >
                <Icon name={r.icon} size={22} />
                {r.label}
              </a>
            )
          })}
      </nav>
    </MotionConfig>
  )
}
