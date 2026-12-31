let cache = null

export async function loadData() {
  if (cache) return cache
  const base = import.meta.env.BASE_URL || '/'
  const res = await fetch(base + 'data.json')
  if (!res.ok) throw new Error('数据加载失败：HTTP ' + res.status)
  cache = await res.json()
  return cache
}

export async function loadGeo() {
  const base = import.meta.env.BASE_URL || '/'
  const res = await fetch(base + 'ningbo.json')
  if (!res.ok) throw new Error('底图加载失败：HTTP ' + res.status)
  return res.json()
}
