import { Link } from 'react-router'
import { PontaHero } from '~/components/ponta-hero'
import { SiteFooter } from '~/components/site-chrome'
import { formatDate } from '~/lib/format'
import { CACHE_HEADERS, pageMeta } from '~/lib/meta'
import { loadShelf } from '~/lib/shelf.server'

import type { Route } from './+types/home'

export const meta: Route.MetaFunction = () => pageMeta({ path: '/' })
export const headers = () => CACHE_HEADERS

/** ホームに並べる件数（作成中なので、新しいものへのリンクだけ） */
const LIMIT = 12

export async function loader({ context }: Route.LoaderArgs) {
  const { items } = await loadShelf(context.cloudflare.env, new Request('https://daimon-s.party/'), {
    withWorks: true,
  })
  return { items: items.slice(0, LIMIT) }
}

export default function Home({ loaderData }: Route.ComponentProps) {
  const { items } = loaderData

  return (
    <div id='top'>
      <PontaHero />

      <main className='section section--minimal'>
        <div className='section-inner'>
          {items.length > 0 && (
            <ul className='link-list'>
              {items.map((item) => (
                <li key={item.key}>
                  <Link to={item.href} prefetch='intent' className='link-list__row'>
                    <time dateTime={item.date} className='link-list__date'>
                      {formatDate(item.date)}
                    </time>
                    <span className='link-list__title'>{item.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>

      <SiteFooter />
    </div>
  )
}
