// ===== 03 AJAX: a JSON API + pages that call it without reloading =====
// Data is kept in items.json (so this also shows files + JSON).
// Run: npm install  ->  node server.js
//   http://localhost:3000/              -> AJAX CRUD with fetch (public/index.html + app.js)
//   http://localhost:3000/jquery.html   -> same thing with jQuery $.get / $.ajax
//   http://localhost:3000/external.html -> fetch a 3rd-party JSON API (like Lab 6)
// AJAX does NOT work on files opened from disk (file://). Always go through the server.
const express = require('express')
const fs = require('fs')
const app = express()

app.use(express.json())             // fetch sends JSON -> req.body
app.use(express.static('public'))   // serves index.html, app.js, ...

const FILE = 'items.json'
const CATEGORIES = ['Books', 'Electronics', 'Clothing', 'Other'] // CHANGE

// ---- read / write the whole list ----
function load() {
  if (!fs.existsSync(FILE)) return []
  try { return JSON.parse(fs.readFileSync(FILE, 'utf8')) } catch (e) { return [] }
}
function save(items) {
  fs.writeFileSync(FILE, JSON.stringify(items, null, 2))
}

// ---- server-side validation (never trust the browser) ----
function validate(body) {
  const errors = []
  const title = (body.title || '').trim()
  if (title.length < 2 || title.length > 60) errors.push('Title must be 2-60 characters.')
  if (!CATEGORIES.includes(body.category)) errors.push('Pick a valid category.')
  return { errors, title }
}

// GET all (with optional ?category= and ?q= filters done on the server)
app.get('/api/items', (req, res) => {
  let items = load()
  if (req.query.category) items = items.filter(i => i.category === req.query.category)
  if (req.query.q) {
    const q = req.query.q.toLowerCase()
    items = items.filter(i => i.title.toLowerCase().includes(q))
  }
  res.json(items)
})

app.get('/api/categories', (req, res) => {
  res.json({ categories: CATEGORIES })
})

// GET one
app.get('/api/items/:id', (req, res) => {
  const item = load().find(i => i.id === Number(req.params.id))
  if (!item) return res.status(404).json({ error: 'Item not found' })
  res.json(item)
})

// CREATE
app.post('/api/items', (req, res) => {
  const { errors, title } = validate(req.body)
  if (errors.length) return res.status(400).json({ errors })
  const items = load()
  const id = items.length ? Math.max(...items.map(i => i.id)) + 1 : 1
  const item = { id, title, category: req.body.category, done: false, createdAt: new Date().toISOString() }
  items.push(item)
  save(items)
  res.status(201).json(item)
})

// UPDATE (send only the fields you change)
app.put('/api/items/:id', (req, res) => {
  const items = load()
  const item = items.find(i => i.id === Number(req.params.id))
  if (!item) return res.status(404).json({ error: 'Item not found' })
  if (req.body.title !== undefined || req.body.category !== undefined) {
    const { errors, title } = validate({ title: req.body.title ?? item.title, category: req.body.category ?? item.category })
    if (errors.length) return res.status(400).json({ errors })
    item.title = title
    item.category = req.body.category ?? item.category
  }
  if (req.body.done !== undefined) item.done = Boolean(req.body.done)
  save(items)
  res.json(item)
})

// DELETE
app.delete('/api/items/:id', (req, res) => {
  const items = load()
  const rest = items.filter(i => i.id !== Number(req.params.id))
  if (rest.length === items.length) return res.status(404).json({ error: 'No such item' })
  save(rest)
  res.json({ deleted: true })
})

app.use((req, res) => res.status(404).json({ error: 'Not found' }))

app.listen(3000, () => console.log('Running on http://localhost:3000'))
