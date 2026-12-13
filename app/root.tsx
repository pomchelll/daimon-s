import { useEffect } from 'react'
import {
  Link,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  isRouteErrorResponse,
  useLocation,
  useRouteLoaderData,
} from 'react-router'

import type { Route } from './+types/root'
import './app.css'
import { PageShell } from './components/site-chrome'

export const links: Route.LinksFunction = () => [{ rel: 'icon', href: '/favicon.ico' }]

export function loader({ context }: Route.LoaderArgs) {
  const env = context.cloudflare.env
  return { gaId: env.GA_TRACKING_ID || null }
}

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void
  }
}

export function Layout({ children }: { children: React.ReactNode }) {
  const data = useRouteLoaderData<typeof loader>('root')
  const gaId = data?.gaId
  const location = useLocation()

  useEffect(() => {
    if (gaId && window.gtag) {
      window.gtag('config', gaId, { page_path: location.pathname })
    }
  }, [gaId, location.pathname])

  // .reveal をスクロールで浮かび上がらせる（ページ遷移のたびに付け直す）
  useEffect(() => {
    const els = document.querySelectorAll<HTMLElement>('.reveal:not(.in-view)')
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('in-view'))
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('in-view')
            io.unobserve(e.target)
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [location.pathname, location.search])

  return (
    <html lang='ja' suppressHydrationWarning>
      <head>
        <meta charSet='utf-8' />
        <meta name='viewport' content='width=device-width, initial-scale=1, viewport-fit=cover' />
        <meta name='theme-color' content='#ffffff' />
        {/* JS が動くときだけ .reveal を隠す（JSなしでも本文が読めるように） */}
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
        <Meta />
        <Links />
        {gaId && (
          <>
            <script async src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`} />
            <script
              dangerouslySetInnerHTML={{
                __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${gaId}');`,
              }}
            />
          </>
        )}
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  )
}

export default function App() {
  return <Outlet />
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const notFound = isRouteErrorResponse(error) && error.status === 404
  let detail: string | undefined
  if (import.meta.env.DEV && error instanceof Error) detail = error.message

  return (
    <PageShell>
      <section className='section section--tight'>
        <div className='section-inner'>
          <div className='section-index'>{notFound ? '404 / NOT FOUND' : 'ERROR'}</div>
          <h1 className='detail-title'>{notFound ? 'ページが見つかりません' : 'ページをひらけませんでした'}</h1>
          <p className='detail-lead'>
            {notFound
              ? 'URLが変わったか、記事が削除されたのかもしれません。'
              : '時間をおいて、もう一度ひらいてみてください。'}
          </p>
          {detail && (
            <pre className='mt-6 overflow-x-auto border border-[var(--hairline)] bg-[var(--paper-elevated)] p-4 text-sm'>
              {detail}
            </pre>
          )}
          <Link to='/' className='text-link mt-10 inline-block'>
            ← BACK TO TOP
          </Link>
        </div>
      </section>
    </PageShell>
  )
}
