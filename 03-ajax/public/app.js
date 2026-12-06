// ===== AJAX with fetch + client-side STATE =====
// Idea: keep the data in ONE array (state). Every change -> update the array -> call render().
let items = []        // STATE: what the server gave us
let oldestFirst = true

const $ = id => document.getElementById(id)

// ---------- helpers ----------
function showError(msg) {
  $('error').textContent = msg
}

// one function for every request: sends/receives JSON, throws on HTTP errors
async function api(url, method = 'GET', body) {
  const options = { method, headers: { 'Content-Type': 'application/json' } }
  if (body) options.body = JSON.stringify(body)
  const res = await fetch(url, options)
  const data = await res.json()
  if (!res.ok) throw new Error(data.errors ? data.errors.join(' ') : data.error || 'Error ' + res.status)
  return data
}

// ---------- READ ----------
async function loadItems() {
  try {
    items = await api('/api/items')
    showError('')
    render()
  } catch (err) {
    showError('Could not load: ' + err.message)
  }
}

async function loadCategories() {
  const data = await api('/api/categories')
  data.categories.forEach(c => {
    $('category').add(new Option(c, c))
    $('filterCat').add(new Option(c, c))
  })
}

// ---------- RENDER: state -> HTML (filter + sort happen here, on the page) ----------
function render() {
  const q = $('search').value.toLowerCase()
  const cat = $('filterCat').value
  const status = $('filterStatus').value

  let shown = items.filter(i =>
    i.title.toLowerCase().includes(q) &&
    (cat === '' || i.category === cat) &&
    (status === 'all' || (status === 'done' ? i.done : !i.done))
  )
  shown.sort((a, b) => oldestFirst ? a.id - b.id : b.id - a.id)

  const list = $('list')
  list.innerHTML = ''
  shown.forEach(item => {
    const li = document.createElement('li')
    li.className = item.done ? 'done' : ''

    const span = document.createElement('span')
    span.textContent = item.title + ' (' + item.category + ')' // textContent = safe, no HTML injection
    span.title = 'Click to toggle done'
    span.onclick = () => toggleItem(item)

    const edit = document.createElement('button')
    edit.textContent = 'Edit'
    edit.onclick = () => editItem(item)

    const del = document.createElement('button')
    del.textContent = 'Delete'
    del.onclick = () => deleteItem(item.id)

    li.append(span, edit, del)
    list.appendChild(li)
  })

  // counts + progress bar
  const done = items.filter(i => i.done).length
  $('count').textContent = `${items.length} item(s), ${done} done, ${items.length - done} remaining · showing ${shown.length}`
  $('barFill').style.width = items.length ? (done / items.length * 100) + '%' : '0%'
}

// ---------- CREATE ----------
$('addForm').onsubmit = async (e) => {
  e.preventDefault() // stop the page from reloading
  try {
    const created = await api('/api/items', 'POST', { title: $('title').value, category: $('category').value })
    items.push(created)      // update state
    $('title').value = ''
    showError('')
    render()                 // redraw
  } catch (err) {
    showError(err.message)   // keep what the user typed
  }
}

// ---------- UPDATE ----------
async function toggleItem(item) {
  try {
    const updated = await api('/api/items/' + item.id, 'PUT', { done: !item.done })
    Object.assign(item, updated)
    render()
  } catch (err) { showError(err.message) }
}

async function editItem(item) {
  const title = prompt('New title', item.title)
  if (title === null) return
  try {
    const updated = await api('/api/items/' + item.id, 'PUT', { title })
    Object.assign(item, updated)
    showError('')
    render()
  } catch (err) { showError(err.message) }
}

// ---------- DELETE ----------
async function deleteItem(id) {
  if (!confirm('Delete this item?')) return
  try {
    await api('/api/items/' + id, 'DELETE')
    items = items.filter(i => i.id !== id)
    render()
  } catch (err) { showError(err.message) }
}

// ---------- events ----------
$('search').oninput = render
$('filterCat').onchange = render
$('filterStatus').onchange = render
$('refreshBtn').onclick = loadItems
$('sortBtn').onclick = () => {
  oldestFirst = !oldestFirst
  $('sortBtn').textContent = oldestFirst ? 'Oldest first' : 'Newest first'
  render()
}

// ---------- start ----------
window.onload = async () => {
  await loadCategories()
  loadItems()
  // AUTO-REFRESH without reload (polling), e.g. for a chat:
  // setInterval(loadItems, 3000)
}
