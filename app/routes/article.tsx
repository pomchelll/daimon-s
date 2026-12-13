import { Link, redirect } from 'react-router'
import { PageShell } from '~/components/site-chrome'
import { Toc } from '~/components/toc'
import avatar from '~/image/daimon-avatar.webp'
import { buildToc, formatDate, imgUrl } from '~/lib/format'
import { CACHE_HEADERS, pageMeta } from '~/lib/meta'
import { cms } from '~/lib/microcms.server'
import { SITE, findBlogCategory } from '~/site'

import type { Route } from './+types/article'

export const headers = () => CACHE_HEADERS

export async function loader({ params, context }: Route.LoaderArgs) {
  const post = await cms(context.cloudflare.env).getBlog(params.contentId)
  if (!post) throw new Response('Not Found', { status: 404 })

  // カテゴリが変わった記事は正しいURLへ転送
  if (post.category.slug !== params.categorySlug) {
    throw redirect(`/${post.category.slug}/${post.id}`, 301)
  }

  const { html, toc } = buildToc(post.content)
  const { content: _omit, ...rest } = post
  return { post: rest, html, toc }
}

export const meta: Route.MetaFunction = ({ data }) => {
  if (!data) return []
  const { post } = data
  const image = post.ogp?.url ?? post.eyecatch?.url
  return pageMeta({
    title: post.title,
    description: post.description,
    path: `/${post.category.slug}/${post.id}`,
    image: image ? `${image}?w=1200&h=630&fit=crop` : undefined,
    type: 'article',
  })
}

export default function ArticlePage({ loaderData }: Route.ComponentProps) {
  const { post, html, toc } = loaderData
  const cat = findBlogCategory(post.category.slug)
  const published = formatDate(post.publishedAt)
  const revised = formatDate(post.revisedAt)

  return (
    <PageShell active='/blog'>
      <article>
        <header className='detail-head reveal'>
          <div className='section-index'>
            <Link to='/blog' prefetch='intent' className='hover:text-[var(--ink)]'>
              ← BLOG
            </Link>{' '}
            / {cat?.en ?? post.category.name}
          </div>
          <h1 className='detail-title'>{post.title}</h1>
          {post.description && <p className='detail-lead'>{post.description}</p>}
          <div className='detail-meta'>
            <time dateTime={post.publishedAt}>{published}</time>
            {revised && revised !== published && (
              <span>
                <time dateTime={post.revisedAt}>{revised}</time> 更新
              </span>
            )}
            {post.tags?.map((t) => <span key={t.id}>#{t.name}</span>)}
          </div>
        </header>

        {post.eyecatch && (
          <div className='detail-cover reveal'>
            <div className='work-frame'>
              <img
                src={imgUrl(post.eyecatch.url, 1600)}
                alt=''
                width={post.eyecatch.width}
                height={post.eyecatch.height}
              />
            </div>
          </div>
        )}

        <div className={`detail-body ${toc.length > 0 ? 'detail-body--toc' : ''}`}>
          <div className='min-w-0'>
            {toc.length > 0 && (
              <details className='toc-box lg:hidden'>
                <summary className='section-index'>CONTENTS — もくじ</summary>
                <div className='mt-4'>
                  <Toc items={toc} />
                </div>
              </details>
            )}
            <div className='article' dangerouslySetInnerHTML={{ __html: html }} />

            <aside className='author-box' aria-label='書いた人'>
              <img src={avatar} alt='' width={56} height={56} />
              <div className='min-w-0 flex-1'>
                <p className='font-medium'>{SITE.author}</p>
                <p className='small-mono'>人間界のエイリアン植物</p>
              </div>
              <Link to='/about' className='text-link' prefetch='intent'>
                PROFILE →
              </Link>
            </aside>
          </div>

          {toc.length > 0 && (
            <aside className='hidden lg:block' aria-label='もくじ'>
              <div className='sticky top-[calc(var(--header-h)+32px)]'>
                <p className='section-index mb-4'>CONTENTS</p>
                <Toc items={toc} trackActive />
              </div>
            </aside>
          )}
        </div>
      </article>
    </PageShell>
  )
}
