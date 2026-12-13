import { Link } from 'react-router'
import { DitherThumb } from '~/components/dither-thumb'
import { ContactBlock, PageShell } from '~/components/site-chrome'
import avatar from '~/image/daimon-avatar.webp'
import { pageMeta } from '~/lib/meta'
import { BLOG_CATEGORIES, SECTIONS, SITE } from '~/site'

import type { Route } from './+types/about'

export const meta: Route.MetaFunction = () => pageMeta({ title: 'プロフィール', path: '/about' })

export default function About() {
  return (
    <PageShell active='/about'>
      <section className='section section--tight'>
        <div className='section-inner'>
          <div className='section-head reveal'>
            <div>
              <div className='section-index'>PROFILE</div>
              <h1 className='section-heading'>{SITE.author}</h1>
            </div>
            <p className='section-note'>DAIMON SHUUUUUUUUUUUUUUUUUU</p>
          </div>

          <div className='about-grid'>
            <div className='reveal'>
              <div className='work-frame about-portrait'>
                <DitherThumb seed='avatar' image={avatar} className='h-full w-full' />
              </div>
              <p className='about-lead'>
                Crafting digital experiences grounded in <em>tactile realism</em>, quiet monochrome aesthetics, and
                thoughtful motion.
              </p>
              <p className='about-body'>
                人間界のエイリアン植物こと、ダイモンです。部屋で育てている植物たち（ダイモンジャングル）のことや、仕事で学んだこと、日々のあれこれを書いています。
              </p>
            </div>

            <div className='reveal'>
              <div className='spec-block'>
                <div className='spec-label'>WRITING ON</div>
                <div className='cap-grid'>
                  {BLOG_CATEGORIES.map((c) => (
                    <span key={c.slug}>
                      {c.en} — {c.name}
                    </span>
                  ))}
                </div>
              </div>
              <div className='spec-block'>
                <div className='spec-label'>INDEX</div>
                <div className='exp-list'>
                  {SECTIONS.map((s) => (
                    <Link key={s.slug} to={`/${s.slug}`} className='exp-item' prefetch='intent'>
                      <span>{s.name}</span>
                      <span className='work-sub'>{s.en} →</span>
                    </Link>
                  ))}
                </div>
              </div>
              <div className='spec-block'>
                <div className='spec-label'>ELSEWHERE</div>
                <div className='exp-list'>
                  <a href={SITE.x.url} target='_blank' rel='noopener noreferrer' className='exp-item'>
                    <span>X（@{SITE.x.handle}）</span>
                    <span className='work-sub'>↗</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      <ContactBlock index='—' />
    </PageShell>
  )
}
