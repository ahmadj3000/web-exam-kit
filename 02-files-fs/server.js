// ===== 02 FILES WITH fs =====  (like Lab 7 Exercise 3)
// Reading list stored in list.txt, one title per line. Every request is logged to log.txt.
// Run: npm install  ->  node server.js  ->  http://localhost:3000
const express = require('express')
const fs = require('fs')
const app = express()

const FILE = 'list.txt' // CHANGE: file name

// escape text before putting it inside HTML (prevents <script> injection)
function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
}

// --- log every request: date + URL ---
app.use((req, res, next) => {
  fs.appendFile('log.txt', new Date().toString() + ' ' + req.url + '\n', () => {})
  next()
})

// --- ONE helper that reads the file and gives an array to the callback ---
// a missing file counts as an empty list, not an error
function readList(callback) {
  fs.readFile(FILE, 'utf8', (err, data) => {
    if (err) return callback([])
    const lines = data.split('\n').map(l => l.trim()).filter(l => l !== '')
    callback(lines)
  })
}

app.get('/', (req, res) => {
  res.send(`<h1>Reading list</h1><ul>
    <li><a href="/list">/list</a></li>
    <li><a href="/add?title=Dune">/add?title=Dune</a></li>
    <li><a href="/remove?title=Dune">/remove?title=Dune</a></li>
    <li><a href="/clear">/clear</a></li>
    <li><a href="/json">/json</a> and <a href="/json/add?name=Ali&age=20">/json/add?name=Ali&age=20</a> (JSON file)</li>
  </ul>`)
})

// READ the file
app.route('/list').get((req, res) => {
  readList(titles => {
    if (titles.length === 0) return res.send('Your list is empty.')
    const lis = titles.map(t => '<li>' + esc(t) + '</li>').join('')
    res.send('<ol>' + lis + '</ol><p>' + titles.length + ' book(s)</p>')
  })
})

// APPEND a line
app.route('/add').get((req, res) => {
  const title = (req.query.title || '').trim()
  if (!title) return res.status(400).send('Missing title')
  readList(titles => {
    if (titles.includes(title)) return res.send('Already in your list: ' + esc(title))
    fs.appendFile(FILE, title + '\n', err => {
      if (err) return res.status(500).send('Could not save')
      res.send('Added: ' + esc(title))
    })
  })
})

// REWRITE the whole file without one line
app.route('/remove').get((req, res) => {
  const title = (req.query.title || '').trim()
  if (!title) return res.status(400).send('Missing title')
  readList(titles => {
    if (!titles.includes(title)) return res.status(404).send('Not in your list: ' + esc(title))
    const rest = titles.filter(t => t !== title)
    const text = rest.length ? rest.join('\n') + '\n' : ''
    fs.writeFile(FILE, text, err => {
      if (err) return res.status(500).send('Could not save')
      res.send('Removed: ' + esc(title))
    })
  })
})

// DELETE the file
app.route('/clear').get((req, res) => {
  fs.unlink(FILE, err => {
    if (err && err.code === 'ENOENT') return res.send('Nothing to clear') // file did not exist
    if (err) return res.status(500).send('Could not delete')
    res.send('List cleared')
  })
})

// ---------- JSON FILE: read -> JSON.parse -> change -> JSON.stringify -> write ----------
const JSON_FILE = 'people.json'

function readJson(callback) {
  fs.readFile(JSON_FILE, 'utf8', (err, data) => {
    if (err) return callback([])
    try { callback(JSON.parse(data)) } catch (e) { callback([]) } // broken file -> empty
  })
}

app.get('/json', (req, res) => {
  readJson(people => res.json(people))
})

app.get('/json/add', (req, res) => {
  const name = (req.query.name || '').trim()
  const age = Number(req.query.age)
  if (!name || !Number.isInteger(age)) return res.status(400).json({ error: 'name and integer age required' })
  readJson(people => {
    people.push({ name, age })
    fs.writeFile(JSON_FILE, JSON.stringify(people, null, 2), err => {
      if (err) return res.status(500).json({ error: 'Could not save' })
      res.json(people)
    })
  })
})

// ---------- SYNC versions (simpler, fine for small exam apps) ----------
// const text = fs.readFileSync(FILE, 'utf8')         // throws if missing -> use fs.existsSync(FILE) first
// fs.writeFileSync(FILE, 'content')
// fs.appendFileSync(FILE, 'line\n')
// fs.unlinkSync(FILE)
// fs.existsSync(FILE)  -> true / false
// fs.mkdirSync('folder', { recursive: true })
// fs.readdirSync('folder') -> array of file names

app.use((req, res) => res.status(404).send('Page not found'))

app.listen(3000, () => console.log('Running on http://localhost:3000'))
