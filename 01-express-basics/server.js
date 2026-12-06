// ===== 01 EXPRESS SKELETON =====
// Run: npm install  ->  node server.js  ->  http://localhost:3000
const express = require('express')
const app = express()

// --- setup (uncomment what you need) ---
// app.set('view engine', 'ejs')                    // EJS pages (views/ folder)
app.use(express.urlencoded({ extended: true }))     // HTML form data -> req.body
app.use(express.json())                             // fetch JSON body -> req.body
// app.use(express.static('public'))                // serve files in public/ (css, js, images)

// --- middleware that runs on EVERY request (e.g. logging) ---
app.use((req, res, next) => {
  console.log(new Date().toISOString(), req.method, req.url)
  next() // ALWAYS call next() or the request hangs
})

app.get('/', (req, res) => {
  res.send(`<h1>Express basics</h1>
  <ul>
    <li><a href="/search?name=ahmad&age=21">/search?name=ahmad&age=21</a> (query string)</li>
    <li><a href="/users/42">/users/42</a> (URL param)</li>
    <li><a href="/demo">/demo</a> (JSON answer)</li>
  </ul>
  <form method="POST" action="/login">
    <input name="username" placeholder="username"> <button>POST /login</button>
  </form>`)
})

// --- 3 ways the browser sends you data ---

// 1) query string: /search?name=ahmad&age=21   -> req.query
app.get('/search', (req, res) => {
  const name = req.query.name
  const age = Number(req.query.age) // query values are ALWAYS strings
  if (!name) return res.status(400).send('Missing name')
  res.send('Name: ' + name + ', age: ' + age)
})

// 2) URL params: /users/42   -> req.params
app.get('/users/:id', (req, res) => {
  res.send('User id: ' + req.params.id)
})

// 3) form or fetch body: POST /login   -> req.body
app.post('/login', (req, res) => {
  res.send('Hello ' + req.body.username)
})

// --- app.route: same path, several methods ---
app.route('/thing')
  .get((req, res) => res.send('GET thing'))
  .post((req, res) => res.send('POST thing'))

// --- ways to answer (pick ONE per request) ---
app.get('/demo', (req, res) => {
  // res.send('text or <b>html</b>')
  // res.json({ ok: true })              // JSON for AJAX
  // res.status(404).send('Not found')   // with an error code
  // res.redirect('/')                   // go to another page
  // res.render('page', { data })        // EJS page (needs view engine)
  res.json({ ok: true, time: new Date() })
})

// --- 404 for unknown routes (keep LAST, after all routes) ---
app.use((req, res) => res.status(404).send('Page not found'))

app.listen(3000, () => console.log('Running on http://localhost:3000'))
