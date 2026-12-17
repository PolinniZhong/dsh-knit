import test from 'node:test'
import assert from 'node:assert/strict'

import { readableTopics, extractKeywords, rankByRelevance } from '../src/host/relevance.js'
import { CORPUS, NOW } from './eval/fixture.mjs'

function labelFor(query) {
  const keywords = extractKeywords([query], 30)
  const { matched, label } = rankByRelevance(CORPUS, keywords, NOW)
  return { label, matched }
}

const CASES = [
  {
    q: '项目文档 索引',
    expect: ['项目文档'],
    deny: ['目文档', '项目文'],
  },
  {
    q: '这个项目有什么文档',
    expect: ['项目', '文档'],
    deny: ['目有什', '什么文'],
  },
  {
    q: '排序算法 相关性排序 BM25',
    expect: ['bm25', '排序算法', '相关性排序'],
    deny: ['关性排', '序算法', '性排序'],
  },
  {
    q: '扩展名白名单都放行什么',
    expect: ['扩展名白名单'],
    deny: ['名白名', '展名白'],
  },
  {
    q: '悬停浮层是怎么做的',
    expect: ['悬停浮层'],
    deny: ['停浮层', '悬停浮'],
  },
  {
    q: '这个灰色太深了，读文档对比度不够',
    expect: ['对比度'],
    deny: ['比度', '灰色太', '色太深'],
  },
]

test('话题标签: 真词必须出现，旧碎片必须不出现', () => {
  const has = (list, term) => list.some((x) => x === term || x.toLowerCase() === term.toLowerCase())
  for (const testCase of CASES) {
    const { label } = labelFor(testCase.q)
    const text = label.join('、')
    assert.ok(label.length > 0, `「${testCase.q}」不该没有标签`)
    for (const want of testCase.expect) {
      assert.ok(has(label, want), `「${testCase.q}」的标签应含「${want}」，实际是「${text}」`)
    }
    for (const bad of testCase.deny) {
      assert.ok(!has(label, bad), `「${testCase.q}」的标签不该含碎片「${bad}」，实际是「${text}」`)
    }
  }
})

test('话题标签: 每个词都必须是输入里真实存在的子串', () => {
  for (const testCase of CASES) {
    const { label } = labelFor(testCase.q)
    for (const term of label) {
      assert.ok(testCase.q.includes(term), `「${term}」不是「${testCase.q}」的子串`)
    }
  }
})

test('话题标签: 合并的是原文区间，不是把词拼起来', () => {
  const keywords = [
    { term: '项目文', weight: 27, spans: [{ text: '项目文档 索引', start: 0, end: 3 }] },
    { term: '目文档', weight: 27, spans: [{ text: '项目文档 索引', start: 1, end: 4 }] },
  ]
  assert.deepEqual(readableTopics(keywords, 3), ['项目文档'])
})

test('话题标签: 相邻但不重叠的两段不合并', () => {
  const keywords = [
    { term: '相关', weight: 12, spans: [{ text: '相关性排序', start: 0, end: 2 }] },
    { term: '性排', weight: 12, spans: [{ text: '相关性排序', start: 2, end: 4 }] },
  ]
  const out = readableTopics(keywords, 3)
  assert.equal(out.length, 2, `相邻的两段应当各自成为一个标签，实际：${out.join('、')}`)
  assert.ok(out.includes('相关') && out.includes('性排'), `实际：${out.join('、')}`)
})

test('话题标签: 合并后过长的丢掉，不吐一长串', () => {
  const long = '一二三四五六七八九十甲乙丙丁'
  const keywords = [
    { term: '一二三', weight: 10, spans: [{ text: long, start: 0, end: 3 }] },
    { term: '二三四', weight: 10, spans: [{ text: long, start: 1, end: 4 }] },
    { term: '三四五', weight: 10, spans: [{ text: long, start: 2, end: 5 }] },
    { term: '四五六', weight: 10, spans: [{ text: long, start: 3, end: 6 }] },
    { term: '五六七', weight: 10, spans: [{ text: long, start: 4, end: 7 }] },
    { term: '六七八', weight: 10, spans: [{ text: long, start: 5, end: 8 }] },
  ]
  const out = readableTopics(keywords, 3)
  for (const term of out) {
    assert.ok(term.length <= 12, `标签「${term}」太长了`)
  }
})

test('话题标签: 没有 spans 时返回空数组（由调用方回落）', () => {
  assert.deepEqual(readableTopics([{ term: '排序', weight: 10 }], 3), [])
  assert.deepEqual(readableTopics([], 3), [])
})

test('话题标签: 按权重降序，且去重', () => {
  const keywords = [
    { term: '甲甲', weight: 5, spans: [{ text: '甲甲 乙乙', start: 0, end: 2 }] },
    { term: '乙乙', weight: 20, spans: [{ text: '甲甲 乙乙', start: 3, end: 5 }] },
    { term: '乙乙', weight: 20, spans: [{ text: '甲甲 乙乙', start: 3, end: 5 }] },
  ]
  assert.deepEqual(readableTopics(keywords, 3), ['乙乙', '甲甲'])
})
