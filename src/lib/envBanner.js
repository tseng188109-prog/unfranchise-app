// 測試站（Vercel 預覽、test 分支，VITE_APP_ENV=test）每一頁最上面放一條橘色橫條，
// 一眼就知道這裡不是大家用的正式站。正式站沒有這個設定，什麼都不會出現。
export function isTestEnv() {
  return import.meta.env.VITE_APP_ENV === 'test'
}

export function mountEnvBanner() {
  if (!isTestEnv() || typeof document === 'undefined') return
  const H = 22
  const bar = document.createElement('div')
  bar.id = 'env-banner'
  bar.setAttribute('role', 'note')
  bar.textContent = '測試環境，這裡的資料都是假的'
  Object.assign(bar.style, {
    position: 'fixed', top: '0', left: '0', right: '0', height: H + 'px', zIndex: '4000',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    background: '#E8792E', color: '#fff', fontSize: '12px', fontWeight: '600', letterSpacing: '0.04em',
    pointerEvents: 'none', boxShadow: '0 1px 4px rgba(0,0,0,0.15)',
  })
  document.body.appendChild(bar)
  document.body.style.paddingTop = H + 'px'
  if (!document.title.startsWith('【測試】')) document.title = '【測試】' + document.title
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', '#E8792E')
}
