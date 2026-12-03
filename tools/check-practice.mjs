// check-practice.mjs — 每日練習內容的自動檢查
// 用法：在專案資料夾執行 node tools/check-practice.mjs
// 會讀 練習資料/素材/*.md 和 練習資料/練習/卡片-*.json，印出每張卡的檢查結果。
import fs from 'node:fs'
import path from 'node:path'

const argDir = process.argv.slice(2).find(a => !a.startsWith('--'))
const ROOT = argDir ? path.resolve(argDir) : path.join(process.cwd(), '練習資料')
const SRC_DIR = path.join(ROOT, '素材')
const CARD_DIR = path.join(ROOT, '練習')
const BANNED = ['下線', '上線', '直屬', '組織', '｜']
const LINE_MAX = 16

// 素材：「## [編號]」到下一個「## 」為止是那段原文
const sources = {}
for (const f of fs.readdirSync(SRC_DIR).filter(f => f.endsWith('.md'))) {
  const text = fs.readFileSync(path.join(SRC_DIR, f), 'utf8')
  const parts = text.split(/^## /m).slice(1)
  for (const p of parts) {
    const m = p.match(/^\[([^\]]+)\]/)
    if (m) sources[m[1]] = { file: f, text: p }
  }
}
const productFile = fs.readFileSync(path.join(SRC_DIR, '產品名稱.md'), 'utf8')
const products = [...productFile.matchAll(/^- (.+?)（/gm)].map(m => m[1].trim())

const digits = s => s.replace(/(\d),(?=\d{3})/g, '$1')
const numbersIn = s => (digits(s).match(/\d+(?:\.\d+)?/g) || [])

const results = []
for (const f of fs.readdirSync(CARD_DIR).filter(f => /^卡片-.*\.json$/.test(f)).sort()) {
  const data = JSON.parse(fs.readFileSync(path.join(CARD_DIR, f), 'utf8'))
  for (const c of data.cards) {
    const checks = []
    const add = (name, ok, detail = '') => checks.push({ name, ok, detail })

    const need = ['id', 'title', 'line', 'scene', 'tryToday', 'sources', 'risk', 'status']
    const miss = need.filter(k => c[k] === undefined || c[k] === '' || (Array.isArray(c[k]) && !c[k].length))
    add('必填欄位都有', !miss.length, miss.length ? '缺：' + miss.join('、') : '')

    const badSrc = (c.sources || []).filter(id => !sources[id])
    add('出處編號存在', !badSrc.length, badSrc.length ? '找不到：' + badSrc.join('、') : (c.sources || []).join('、'))

    const g = c.game || {}
    const allText = [c.line, c.scene, c.tryToday, g.question, ...(g.options || []), g.hint].filter(Boolean).join('\n')
    const srcText = digits((c.sources || []).map(id => sources[id]?.text || '').join('\n'))
    const srcNums = new Set(numbersIn(srcText))
    const nums = [...new Set(numbersIn(allText))]
    const badNums = nums.filter(n => !srcNums.has(n))
    add('數字都對得上素材', !badNums.length, badNums.length ? '素材裡找不到：' + badNums.join('、') : (nums.length ? '檢查了 ' + nums.join('、') : '沒有數字'))

    // 每個 ™／® 都要落在清單裡某個完整產品名稱上，不然就印出附近的字
    const okProd = new Set(), badProd = new Set()
    for (const m of allText.matchAll(/[™®]/g)) {
      const at = m.index
      const hitP = products.find(p => {
        for (let i = allText.indexOf(p); i >= 0; i = allText.indexOf(p, i + 1)) if (i <= at && at < i + p.length) return true
        return false
      })
      if (hitP) okProd.add(hitP); else badProd.add(allText.slice(Math.max(0, at - 6), at + 8))
    }
    add('產品名稱在清單裡', !badProd.size, badProd.size ? '不在清單：' + [...badProd].join('、') : (okProd.size ? [...okProd].join('、') : '沒有提到產品'))

    const allCard = JSON.stringify(c)
    const hit = BANNED.filter(w => allCard.includes(w))
    add('沒有不該用的詞', !hit.length, hit.length ? '出現：' + hit.join('、') : '')

    const len = [...(c.line || '')].length
    add('好記的話 16 字以內', len <= LINE_MAX, len + ' 字')

    const gameOk = !c.game || (Array.isArray(g.options) && Number.isInteger(g.answer) && g.answer >= 0 && g.answer < g.options.length && !!g.hint)
    add('遊戲答案和提示齊全', gameOk, c.game ? g.type : '沒有遊戲')

    results.push({ file: f, id: c.id, title: c.title, risk: c.risk, checks })
  }
}

let fail = 0
for (const r of results) {
  const bad = r.checks.filter(x => !x.ok)
  fail += bad.length
  console.log(`${bad.length ? '✗' : '✓'} ${r.id}「${r.title}」（${r.risk}）`)
  for (const x of r.checks) console.log(`    ${x.ok ? '✓' : '✗'} ${x.name}${x.detail ? '：' + x.detail : ''}`)
}
console.log(`\n共 ${results.length} 張卡，${fail ? fail + ' 個問題' : '全部通過'}`)
if (process.argv.includes('--json')) fs.writeFileSync(path.join(ROOT, '..', 'check-result.json'), JSON.stringify(results, null, 2))
process.exit(fail ? 1 : 0)
