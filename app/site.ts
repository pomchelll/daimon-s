export const SITE = {
  name: 'DAIMON SHU',
  url: 'https://daimon-s.party',
  author: 'ダイモン シュウ',
  description:
    'ダイモン シュウの個人サイト。植物のこと、仕事での学び、日々のことを書いています。',
  x: { handle: 'donalddshu1', url: 'https://x.com/donalddshu1' },
}

/**
 * microCMS のカテゴリ（記事URLの /{slug}/{id} に使う）。
 * 表示上はすべて「ブログ」にまとめ、カードの小見出しにだけ en を出す。
 */
export const BLOG_CATEGORIES = [
  { id: 'n-qv82qvl', slug: 'learning', name: '学び', en: 'LEARNING' },
  { id: 'ws9xx-twte', slug: 'plants', name: '植物', en: 'PLANTS' },
  { id: 'cgxkplli7x', slug: 'dairy', name: '日々', en: 'DAILY' },
] as const

export const findBlogCategory = (slug: string | undefined) =>
  BLOG_CATEGORIES.find((c) => c.slug === slug)

/** メニューに並ぶ棚。blog は microCMS、products / projects は app/works.ts */
export const SECTIONS = [
  {
    slug: 'blog',
    name: 'ブログ',
    en: 'BLOG',
    description: '学んだこと、植物のこと、日々のあれこれ',
    empty: 'まだ記事がありません。microCMS で記事を公開すると、ここに並びます。',
  },
  {
    slug: 'products',
    name: 'プロダクト作成',
    en: 'PRODUCTS',
    description: 'Webサービスから、手で触れるものづくりまで',
    empty: 'プロダクトを準備中です。',
  },
  {
    slug: 'projects',
    name: 'プロジェクト',
    en: 'PROJECTS',
    description: '取り組んできたプロジェクト',
    empty: 'プロジェクトを準備中です。',
  },
] as const

export type SectionSlug = (typeof SECTIONS)[number]['slug']

export const findSection = (slug: string | undefined) =>
  SECTIONS.find((s) => s.slug === slug)

/** 1ページに並べる記事数（超えたら次ページへ） */
export const PER_SHELF = 24
