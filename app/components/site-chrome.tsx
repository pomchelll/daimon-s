import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { SITE } from '~/site'

/** ヘッダー中央の東京時刻。サーバーでは描かず、ブラウザで埋める */
function LiveClock() {
  const [now, setNow] = useState<string | null>(null)
  useEffect(() => {
    const fmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Tokyo',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    })
    const tick = () => setNow(fmt.format(new Date()))
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [])
  return <span>{now ?? '--:--:--'} JST</span>
}

const NAV = [
  { to: '/blog', label: 'BLOG' },
  { to: '/#works', label: 'WORKS' },
  { to: '/about', label: 'ABOUT' },
] as const

export function SiteHeader({ active, children }: { active?: string; children?: React.ReactNode }) {
  return (
    <header className='site-header'>
      <div className='brand-group'>
        <Link to='/' className='brand-mark' prefetch='intent'>
          DAIMON
        </Link>
        <span className='brand-sub'>PORTFOLIO {String(new Date().getFullYear()).slice(2)}</span>
      </div>

      <div className='header-meta' aria-hidden>
        <span className='status-dot' />
        <span>TOKYO — 35.6762° N</span>
        <span>/</span>
        <LiveClock />
      </div>

      <nav className='header-nav' aria-label='メイン'>
        {NAV.map((n) => (
          <Link
            key={n.to}
            to={n.to}
            className='nav-link'
            prefetch='intent'
            aria-current={active === n.to ? 'page' : undefined}
          >
            {n.label}
          </Link>
        ))}
        {children}
      </nav>
    </header>
  )
}

export function SiteFooter() {
  return (
    <div className='site-footer-wrap'>
      <footer className='site-footer'>
        <span>
          © {new Date().getFullYear()} DAIMON SHUUUUUUUUUUUUUUUUUU — ALL RIGHTS RESERVED.
        </span>
        <div className='footer-links'>
          <a href='#top'>TOP ↑</a>
          <Link to='/blog'>BLOG</Link>
          <Link to='/about'>ABOUT</Link>
          <a href={SITE.x.url} target='_blank' rel='noopener noreferrer'>
            X ↗
          </a>
        </div>
      </footer>
    </div>
  )
}

/** 「CONTACT」ブロック。連絡は X でうけつける */
export function ContactBlock({ index }: { index: string }) {
  return (
    <section className='contact-section' id='contact'>
      <div className='section-inner reveal'>
        <div className='section-index'>{index} / CONTACT</div>
        <h2 className='contact-cta'>
          Let’s create something <em>quiet</em> and lasting.
        </h2>
        <a href={SITE.x.url} target='_blank' rel='noopener noreferrer' className='email-btn'>
          <span>@{SITE.x.handle}</span>
          <span className='copy-tag'>X ↗</span>
        </a>
      </div>
    </section>
  )
}

/** ページの骨格：固定ヘッダー → 中身 → フッター */
export function PageShell({ active, children }: { active?: string; children: React.ReactNode }) {
  return (
    <div className='page' id='top'>
      <SiteHeader active={active} />
      <main className='page-main'>{children}</main>
      <SiteFooter />
    </div>
  )
}
