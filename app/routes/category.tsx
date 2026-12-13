import { Link, redirect } from 'react-router'
import { PostCard } from '~/components/post-card'
import { PageShell } from '~/components/site-chrome'
import { CACHE_HEADERS, pageMeta } from '~/lib/meta'
import { loadShelf, loadWorksShelf } from '~/lib/shelf.server'
import { findBlogCategory, findSection } from '~/site'

import type { Route } from './+types/category'

export const headers = () => CACHE_HEADERS

export async function loader({ params, request, context }: Route.LoaderArgs) {
  // 旧カテゴリ（/learning など）の一覧は「ブログ」へ
  if (findBlogCategory(params.categorySlug)) throw redirect('/blog', 301)

  const section = findSection(params.categorySlug)
  if (!section) throw new Response('Not Found', { status: 404 })
  const shelf =
    section.slug === 'blog' ? await loadShelf(context.cloudflare.env, request) : loadWorksShelf(section.slug)
  return { ...shelf, section }
}

export const meta: Route.MetaFunction = ({ data }) =>
  data
    ? pageMeta({
        title: data.section.name,
        description: data.section.description,
        path: `/${data.section.slug}${data.page > 1 ? `?page=${data.page}` : ''}`,
      })
    : []

export default function SectionPage({ loaderData }: Route.ComponentProps) {
  const { section, items, offset, page, prev, next } = loaderData
  const active = section.slug === 'blog' ? '/blog' : '/#works'

  return (
    <PageShell active={active}>
      <section className='section section--tight'>
        <div className='section-inner'>
          <div className='section-head reveal'>
            <div>
              <div className='section-index'>
                {section.en}
                {page > 1 && ` / PAGE ${String(page).padStart(2, '0')}`}
              </div>
              <h1 className='section-heading'>{section.name}</h1>
            </div>
            <p className='section-note'>{section.description}</p>
          </div>

          {items.length === 0 ? (
            <p className='section-note reveal'>{section.empty}</p>
          ) : (
            <div className='card-grid'>
              {items.map((item, i) => (
                <PostCard key={item.key} item={item} number={offset + i + 1} />
              ))}
            </div>
          )}

          {(prev || next) && (
            <nav className='pager' aria-label='ページ送り'>
              {prev ? (
                <Link to={prev === '?' ? `/${section.slug}` : prev} className='text-link' prefetch='intent'>
                  ← NEWER
                </Link>
              ) : (
                <span />
              )}
              {next && (
                <Link to={next} className='text-link' prefetch='intent'>
                  OLDER →
                </Link>
              )}
            </nav>
          )}
        </div>
      </section>
    </PageShell>
  )
}
