// ===== Fetch a 3rd-party JSON API (Lab 6 pattern) =====
// 1) open the URL in the browser first to SEE the JSON structure
// 2) use the right field names (todo.completed, data.todos, data.recipes, ...)
const PRIMARY = 'https://cdn.jsdelivr.net/gh/Ovi/DummyJSON@master/database/todos.json'
const FALLBACK = 'https://dummyjson.com/todos?limit=0'

let todos = []          // STATE
let oldestFirst = true
const $ = id => document.getElementById(id)

// try one URL, if it fails try the other
async function fetchJson(url, fallbackUrl) {
  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error('HTTP ' + res.status)
    return await res.json()
  } catch (err) {
    if (!fallbackUrl) throw err
    console.log('Primary failed, using fallback:', err.message)
    return fetchJson(fallbackUrl)
  }
}

async function loadTodos() {
  $('error').textContent = ''
  $('grid').textContent = 'Loading...'
  try {
    const data = await fetchJson(PRIMARY, FALLBACK)
    const list = Array.isArray(data) ? data : data.todos // the two URLs return different shapes!
    todos = list.slice(0, 40)                            // only 40
    render()
  } catch (err) {
    $('grid').textContent = ''
    $('error').textContent = 'Could not load tasks: ' + err.message
  }
}

function render() {
  const q = $('search').value.toLowerCase()
  const status = $('status').value
  let shown = todos.filter(t =>
    t.todo.toLowerCase().includes(q) &&
    (status === 'all' || (status === 'done' ? t.completed : !t.completed))
  )
  shown.sort((a, b) => oldestFirst ? a.id - b.id : b.id - a.id)

  const grid = $('grid')
  grid.innerHTML = ''
  shown.forEach(t => {
    const card = document.createElement('div')
    card.className = 'card' + (t.completed ? ' done' : '')
    card.textContent = `#${t.id} ${t.todo} — ${t.completed ? 'done' : 'pending'}`
    card.onclick = () => { t.completed = !t.completed; render() } // toggle in STATE, then redraw
    grid.appendChild(card)
  })

  const done = todos.filter(t => t.completed).length
  $('stats').textContent = `Fetched: ${todos.length} · Completed: ${done} · Remaining: ${todos.length - done}`
  $('barFill').style.width = todos.length ? (done / todos.length * 100) + '%' : '0%'
}

// ---------- recipes: pick a random one ----------
let recipes = []
async function surprise() {
  try {
    if (!recipes.length) {
      const data = await fetchJson('https://dummyjson.com/recipes?limit=0')
      recipes = data.recipes
    }
    const pool = $('topRated').checked ? recipes.filter(r => r.rating >= 4.5) : recipes
    const r = pool[Math.floor(Math.random() * pool.length)]

    const box = $('recipe')
    box.innerHTML = ''
    const h = document.createElement('h3')
    h.textContent = `${r.name} (${r.rating}★, ${r.difficulty}, ${r.prepTimeMinutes + r.cookTimeMinutes} min)`
    const loading = document.createElement('p')
    loading.textContent = 'Image loading...'
    const img = document.createElement('img')
    img.width = 250
    img.style.display = 'none'
    img.onload = () => { loading.remove(); img.style.display = 'block' } // loading indicator
    img.onerror = () => { loading.textContent = 'Image failed to load' }
    img.src = r.image
    box.append(h, loading, img)
  } catch (err) {
    $('recipe').textContent = 'Error: ' + err.message
  }
}

$('search').oninput = render
$('status').onchange = render
$('fetchBtn').onclick = loadTodos
$('sortBtn').onclick = () => {
  oldestFirst = !oldestFirst
  $('sortBtn').textContent = oldestFirst ? 'Oldest first' : 'Newest first'
  render()
}
$('surprise').onclick = surprise

loadTodos()
