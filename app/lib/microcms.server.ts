import { createClient } from 'microcms-js-sdk'
import type { Blog, BlogSummary } from '~/types'

const LIST_FIELDS = [
  'id',
  'title',
  'description',
  'eyecatch',
  'category',
  'tags',
  'publishedAt',
  'revisedAt',
  'createdAt',
  'updatedAt',
]

export function cms(env: Env) {
  if (import.meta.env.DEV && (!env.MICROCMS_SERVICE_DOMAIN || !env.MICROCMS_API_KEY)) {
    // .dev.vars がなくても見た目を確認できるよう、開発中だけ見本の記事を返す
    return sampleCms()
  }
  if (!env.MICROCMS_SERVICE_DOMAIN || !env.MICROCMS_API_KEY) {
    throw new Error(
      'MICROCMS_SERVICE_DOMAIN と MICROCMS_API_KEY が設定されていません。ローカルでは .dev.vars、本番では Cloudflare の Variables and Secrets に登録してください。',
    )
  }
  const client = createClient({
    serviceDomain: env.MICROCMS_SERVICE_DOMAIN,
    apiKey: env.MICROCMS_API_KEY,
  })

  return {
    async listBlogs(opts: { offset: number; limit: number }) {
      return client.getList<BlogSummary>({
        endpoint: 'blogs',
        queries: {
          orders: '-publishedAt',
          limit: opts.limit,
          offset: Math.max(0, opts.offset),
          fields: LIST_FIELDS,
        },
      })
    },

    async getBlog(id: string) {
      try {
        return await client.get<Blog>({ endpoint: 'blogs', contentId: id })
      } catch (e) {
        if (e instanceof Error && e.message.includes('status: 404')) return null
        throw e
      }
    },

    async allBlogsForSitemap() {
      return client.getAllContents<Pick<Blog, 'id' | 'revisedAt' | 'category'>>({
        endpoint: 'blogs',
        queries: { fields: ['id', 'revisedAt', 'category.slug'] },
      })
    },
  }
}

/** 開発用の見本データ（本番ビルドでは使われない） */
function sampleCms() {
  const cats = [
    { slug: 'learning', name: '学び' },
    { slug: 'plants', name: '植物' },
    { slug: 'dairy', name: '日々' },
  ]
  const titles = [
    'モンステラの新芽がひらくまで',
    'デザインレビューで学んだ、問いの立て方',
    '冬の窓辺と、湿度計のはなし',
    'Cloudflare Workers で個人サイトを動かす',
    'ダイモンジャングルの植え替え記録',
    '日曜日の散歩と、古本屋',
    'React Router v7 に移行してみた',
    'ビカクシダの板付けに挑戦',
    '会議の議事録をうまく書くコツ',
    '雨の日の植物観察',
  ]
  const posts: Blog[] = titles.map((title, i) => {
    const date = new Date(Date.UTC(2026, 11, 10 - i * 4)).toISOString()
    const c = cats[i % cats.length]
    return {
      id: `sample-${i + 1}`,
      title,
      description: i % 2 === 0 ? 'これは開発用の見本記事です。microCMS につなぐと本物の記事に置き換わります。' : undefined,
      content:
        '<p>これは開発用の見本記事です。</p><h2 id="a">はじめに</h2><p>本文が入ります。<a href="#">リンク</a>や<strong>強調</strong>、<code>code</code> も。</p><h3 id="b">小見出し</h3><blockquote>引用のスタイル</blockquote><h2 id="c">おわりに</h2><p>おしまい。</p>',
      category: { id: c.slug, ...c, createdAt: date, updatedAt: date, publishedAt: date, revisedAt: date },
      createdAt: date,
      updatedAt: date,
      publishedAt: date,
      revisedAt: date,
    }
  })
  return {
    async listBlogs(opts: { offset: number; limit: number }) {
      const offset = Math.max(0, opts.offset)
      return { contents: posts.slice(offset, offset + opts.limit), totalCount: posts.length, offset, limit: opts.limit }
    },
    async getBlog(id: string) {
      return posts.find((p) => p.id === id) ?? null
    },
    async allBlogsForSitemap() {
      return posts
    },
  }
}
