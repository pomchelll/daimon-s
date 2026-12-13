import { Link } from 'react-router'
import { DitherThumb } from '~/components/dither-thumb'
import { PageShell } from '~/components/site-chrome'
import { formatDate } from '~/lib/format'
import { CACHE_HEADERS, pageMeta } from '~/lib/meta'
import { findSection } from '~/site'
import { findWork, workStyle } from '~/works'

import type { Route } from './+types/work'

export const headers = () => CACHE_HEADERS

export function loader({ params, request }: Route.LoaderArgs) {
  const sectionSlug = new URL(request.url).pathname.split('/')[1]
  const work = findWork(sectionSlug, params.workId)
  const section = findSection(sectionSlug)
  if (!work || !section) throw new Response('Not Found', { status: 404 })
  return { work, section: { slug: section.slug, name: section.name, en: section.en } }
}

export const meta: Route.MetaFunction = ({ data }) =>
  data
    ? pageMeta({
        title: data.work.title,
        description: data.work.description,
        path: `/${data.work.section}/${data.work.id}`,
        image: data.work.image,
        type: 'article',
      })
    : []

export default function WorkPage({ loaderData }: Route.ComponentProps) {
  const { work, section } = loaderData
  const { label, en } = workStyle(work)

  return (
    <PageShell active='/#works'>
      <article>
        <header className='detail-head reveal'>
          <div className='section-index'>
            <Link to={`/${section.slug}`} prefetch='intent' className='hover:text-[var(--ink)]'>
              ← {section.en}
            </Link>{' '}
            / {en}
          </div>
          <h1 className='detail-title'>{work.title}</h1>
          {work.description && <p className='detail-lead'>{work.description}</p>}
          <div className='detail-meta'>
            <time dateTime={work.date}>{formatDate(work.date)}</time>
            <span>{label}</span>
            {work.url && (
              <a href={work.url} target='_blank' rel='noreferrer' className='text-link'>
                OPEN ↗
              </a>
            )}
          </div>
        </header>

        <div className='detail-cover reveal'>
          <div className='work-frame'>
            {work.image ? (
              <img src={work.image} alt='' />
            ) : (
              <DitherThumb seed={`${work.section}-${work.id}`} className='h-full w-full' />
            )}
          </div>
        </div>

        <div className='detail-body'>
          {work.body && <div className='article max-w-[42rem]' dangerouslySetInnerHTML={{ __html: work.body }} />}
        </div>
      </article>
    </PageShell>
  )
}
