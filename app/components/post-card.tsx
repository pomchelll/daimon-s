import { Link } from 'react-router'
import { formatDate } from '~/lib/format'
import type { ShelfItem } from '~/types'
import { DitherThumb } from './dither-thumb'

const no = (n: number) => String(n).padStart(2, '0')

/** 作品・記事のカード（網点サムネイル＋番号つきの見出し） */
export function PostCard({ item, number }: { item: ShelfItem; number: number }) {
  return (
    <Link to={item.href} className='work-card reveal' prefetch='intent'>
      <div className='work-frame'>
        <DitherThumb seed={item.key} image={item.image} className='work-canvas' />
        <span className='work-badge'>READ ↗</span>
      </div>
      <div className='work-meta'>
        <h3 className='work-title'>
          <span className='work-num'>{no(number)}</span>
          {item.title}
        </h3>
        <span className='work-sub'>
          {formatDate(item.date).slice(0, 4)} / {item.label}
        </span>
      </div>
      {item.description && <p className='work-desc'>{item.description}</p>}
    </Link>
  )
}

/** 索引のような1行リスト */
export function IndexList({ items, start }: { items: ShelfItem[]; start: number }) {
  return (
    <div className='index-list reveal'>
      {items.map((item, i) => (
        <Link key={item.key} to={item.href} className='index-row' prefetch='intent'>
          <span className='index-row__no'>{no(start + i)}</span>
          <span className='index-row__title'>{item.title}</span>
          <span className='index-row__meta'>
            {formatDate(item.date)} / {item.label}
          </span>
        </Link>
      ))}
    </div>
  )
}
