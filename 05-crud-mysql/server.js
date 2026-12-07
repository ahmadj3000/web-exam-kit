// ===== 05 CRUD with MySQL (mysql2) + EJS =====  (Lab 10)
// Same app as 04 but with SQL. Needs MySQL running (XAMPP / MySQL Workbench / MySQL server).
// The database + tables are created automatically on start (see schema.sql for the SQL).
// Run: npm install  ->  node server.js  ->  http://localhost:3000
//
// ALWAYS use ? placeholders:  pool.query('SELECT * FROM items WHERE id = ?', [id])
// NEVER glue user input into SQL: "... WHERE id = " + id   <- SQL injection
const express = require('express')
const mysql = require('mysql2/promise')
const app = express()

const DB = { host: 'localhost', user: 'root', password: '' } // CHANGE: your MySQL user/password
const DB_NAME = 'examdb'                                     // CHANGE
const CATEGORIES = ['Books', 'Electronics', 'Clothing', 'Other']

app.set('view engine', 'ejs')
app.use(express.urlencoded({ extended: true }))
app.use(express.static('public'))

let pool // set in start()

// ---------- VALIDATION (same as 04) ----------
function validate(body) {
  const errors = []
  const data = {
    title: (body.title || '').trim(),
    category: body.category,
    price: body.price,
    description: (body.description || '').trim()
  }
  if (data.title.length < 3 || data.title.length > 60) errors.push('Title must be 3 to 60 characters.')
  if (!CATEGORIES.includes(data.category)) errors.push('Choose a valid category.')
  if (!/^\d{1,4}(\.\d{1,2})?$/.test(data.price || '')) errors.push('Price must be a number like 12 or 12.50.')
  if (data.description.length > 300) errors.push('Description must be at most 300 characters.')
  return { errors, data }
}

// id must be a positive whole number, else treat as not found
async function findItem(id) {
  if (!/^\d+$/.test(id)) return null
  const [rows] = await pool.query('SELECT * FROM items WHERE id = ?', [id])
  return rows[0] || null // rows is always an array
}

async function logActivity(itemId, action) {
  await pool.query('INSERT INTO activity (item_id, action) VALUES (?, ?)', [itemId, action])
}

// ---------- READ ALL (list) + FILTER + SEARCH (build WHERE step by step) ----------
app.get('/', async (req, res) => {
  const { category, status, q } = req.query
  const where = []
  const params = []
  if (CATEGORIES.includes(category)) { where.push('category = ?'); params.push(category) }
  if (status === 'done') where.push('done = 1')
  if (status === 'todo') where.push('done = 0')
  if (q) { where.push('description LIKE ?'); params.push('%' + q + '%') } // LIKE is case-insensitive by default in MySQL

  const sqlWhere = where.length ? ' WHERE ' + where.join(' AND ') : ''
  const [items] = await pool.query('SELECT * FROM items' + sqlWhere + ' ORDER BY created_at DESC, id DESC', params)
  const doneCount = items.filter(i => i.done).length

  res.render('index', { items, doneCount, categories: CATEGORIES, category: category || '', status: status || '', q: q || '' })
})

// ---------- CREATE: show empty form ----------
app.get('/items/new', (req, res) => {
  res.render('form', { item: {}, errors: [], categories: CATEGORIES, action: '/items', heading: 'New item' })
})

// ---------- CREATE: save new item ----------
app.post('/items', async (req, res) => {
  const { errors, data } = validate(req.body)
  if (errors.length) {
    return res.status(400).render('form', { item: req.body, errors, categories: CATEGORIES, action: '/items', heading: 'New item' })
  }
  const [result] = await pool.query(
    'INSERT INTO items (title, category, price, description) VALUES (?, ?, ?, ?)',
    [data.title, data.category, data.price, data.description]
  )
  await logActivity(result.insertId, 'Created')
  res.redirect('/items/' + result.insertId) // insertId = the new AUTO_INCREMENT id
})

// ---------- READ ONE (details) (+ its 20 latest activities: one-to-many) ----------
app.get('/items/:id', async (req, res) => {
  const item = await findItem(req.params.id)
  if (!item) return res.status(404).render('404')
  const [activity] = await pool.query(
    'SELECT * FROM activity WHERE item_id = ? ORDER BY created_at DESC, id DESC LIMIT 20', [item.id]
  )
  res.render('show', { item, activity })
})

// ---------- EDIT: show pre-filled form ----------
app.get('/items/:id/edit', async (req, res) => {
  const item = await findItem(req.params.id)
  if (!item) return res.status(404).render('404')
  res.render('form', { item, errors: [], categories: CATEGORIES, action: `/items/${item.id}/edit`, heading: 'Edit item' })
})

// ---------- EDIT: save changes ----------
app.post('/items/:id/edit', async (req, res) => {
  const item = await findItem(req.params.id)
  if (!item) return res.status(404).render('404')
  const { errors, data } = validate(req.body)
  if (errors.length) {
    return res.status(400).render('form', { item: { ...req.body, id: item.id }, errors, categories: CATEGORIES, action: `/items/${item.id}/edit`, heading: 'Edit item' })
  }
  await pool.query(
    'UPDATE items SET title = ?, category = ?, price = ?, description = ? WHERE id = ?',
    [data.title, data.category, data.price, data.description, item.id]
  )
  await logActivity(item.id, 'Edited')
  res.redirect('/items/' + item.id)
})

// ---------- UPDATE one field (toggle done) ----------
app.post('/items/:id/toggle', async (req, res) => {
  const item = await findItem(req.params.id)
  if (!item) return res.status(404).render('404')
  await pool.query('UPDATE items SET done = NOT done WHERE id = ?', [item.id])
  await logActivity(item.id, item.done ? 'Marked not done' : 'Marked done')
  res.redirect('/items/' + item.id)
})

// ---------- DELETE (activity rows go too: ON DELETE CASCADE) ----------
app.post('/items/:id/delete', async (req, res) => {
  const [result] = await pool.query('DELETE FROM items WHERE id = ?', [req.params.id])
  if (result.affectedRows === 0) return res.status(404).render('404') // affectedRows = how many rows changed
  res.redirect('/')
})

// ---------- JSON API (for AJAX) ----------
app.get('/api/items', async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM items ORDER BY id DESC')
  res.json(rows)
})

app.use((req, res) => res.status(404).render('404'))
app.use((err, req, res, next) => {
  console.error(err)
  res.status(500).send('Something went wrong: ' + err.message)
})

// ---------- create DB + tables, seed, start ----------
// ##### [BORROW: MYSQL] to add MySQL to another template: require('mysql2/promise'), the DB consts at the top,
// `let pool`, and this start() (CREATE DATABASE + createPool + your CREATE TABLEs).  npm install mysql2
async function start() {
  const conn = await mysql.createConnection(DB)
  await conn.query(`CREATE DATABASE IF NOT EXISTS ${DB_NAME}`)
  await conn.end()

  pool = mysql.createPool({ ...DB, database: DB_NAME })

  await pool.query(`CREATE TABLE IF NOT EXISTS items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(60) NOT NULL,
    category VARCHAR(20) NOT NULL,
    price DECIMAL(8,2) NOT NULL DEFAULT 0,
    description VARCHAR(300) NOT NULL DEFAULT '',
    done BOOLEAN NOT NULL DEFAULT FALSE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`)
  await pool.query(`CREATE TABLE IF NOT EXISTS activity (
    id INT AUTO_INCREMENT PRIMARY KEY,
    item_id INT NOT NULL,
    action VARCHAR(100) NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE
  )`)

  const [[{ n }]] = await pool.query('SELECT COUNT(*) AS n FROM items')
  if (n === 0) {
    await pool.query(
      'INSERT INTO items (title, category, price, description, done) VALUES ?',
      [[
        ['Intro to Algorithms', 'Books', 45, 'Black hardcover, CLRS', false],
        ['USB-C charger', 'Electronics', 15, 'White 65W charger', true],
        ['AUB hoodie', 'Clothing', 30, 'Black, size M', false]
      ]] // bulk insert: VALUES ? with an array of rows
    )
    console.log('Seeded 3 items')
  }

  app.listen(3000, () => console.log('Running on http://localhost:3000'))
}

start().catch(err => console.error('MySQL error:', err.message))

/* ===== SQL CHEAT SHEET =====
const [rows] = await pool.query('SELECT * FROM t WHERE a = ? AND b > ?', [a, b])     -> array of objects
const [result] = await pool.query('INSERT INTO t (a, b) VALUES (?, ?)', [a, b])       -> result.insertId
const [result] = await pool.query('UPDATE t SET a = ? WHERE id = ?', [a, id])         -> result.affectedRows
const [result] = await pool.query('DELETE FROM t WHERE id = ?', [id])                 -> result.affectedRows
Clamp a value 0..100 in SQL:  SET hunger = LEAST(100, GREATEST(0, hunger + ?))
Count:  SELECT COUNT(*) AS n FROM t           Latest 20:  ORDER BY created_at DESC LIMIT 20
Join:   SELECT a.*, b.name FROM a JOIN b ON b.id = a.b_id
Transaction (several queries all-or-nothing):
  const c = await pool.getConnection(); await c.beginTransaction()
  try { await c.query(...); await c.query(...); await c.commit() } catch (e) { await c.rollback(); throw e } finally { c.release() }
*/