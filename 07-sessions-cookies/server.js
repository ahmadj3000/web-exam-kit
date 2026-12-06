// ===== 07 STATE MANAGEMENT: sessions + cookies (+ live chat with polling) =====  (Lab 8 Ex2, session/cookie slides)
// HTTP forgets you between requests. To remember a user:
//   COOKIE  = small data stored in the BROWSER, sent with every request      -> res.cookie / req.cookies
//   SESSION = data stored on the SERVER, browser only keeps a session-id cookie -> req.session
// Parts:
//   /login /logout  username-only login kept in req.session
//   /chat           global chat saved in MongoDB, updates every 2 s with fetch (no reload)
//   /shop /cart     shopping cart kept in req.session (exercise from the slides)
//   /cookies        visit counter + theme preference kept in cookies
// Run: npm install  ->  node server.js  ->  http://localhost:3000
// Test two users: open one normal window + one incognito (each has its own session cookie).
const express = require('express')
const session = require('express-session')
const cookieParser = require('cookie-parser')
const mongoose = require('mongoose')
const app = express()

const MONGO_URI = 'mongodb://127.0.0.1:27017/examdb_chat' // CHANGE

app.set('view engine', 'ejs')
app.use(express.urlencoded({ extended: true }))
app.use(express.json())
app.use(express.static('public'))
app.use(cookieParser())                       // fills req.cookies
app.use(session({
  secret: 'change-this-secret',               // signs the session-id cookie
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 24 * 60 * 60 * 1000 }     // 1 day, in ms
}))

// make the username available in EVERY view as `username`
app.use((req, res, next) => {
  res.locals.username = req.session.username || null
  next()
})

// protect routes: only logged-in users get through
function requireLogin(req, res, next) {
  if (!req.session.username) return res.redirect('/login')
  next()
}

// ================= LOGIN / LOGOUT =================
app.get('/', (req, res) => res.redirect(req.session.username ? '/chat' : '/login'))

app.get('/login', (req, res) => {
  res.render('login', { error: null, value: '' })
})

app.post('/login', (req, res) => {
  const name = (req.body.username || '').trim()
  if (name.length < 2 || name.length > 30) {
    return res.status(400).render('login', { error: 'Username must be 2 to 30 characters.', value: name })
  }
  req.session.username = name                 // <-- the "state" we remember
  res.redirect('/chat')
})

app.post('/logout', (req, res) => {
  req.session.destroy(() => {                 // deletes the session (messages in DB stay!)
    res.clearCookie('connect.sid')            // the default session cookie name
    res.redirect('/login')
  })
})

// ================= CHAT (MongoDB + polling) =================
const Message = mongoose.model('Message', new mongoose.Schema({
  sender: String,
  text: String,
  createdAt: { type: Date, default: Date.now }
}))

app.get('/chat', requireLogin, async (req, res) => {
  const messages = await Message.find().sort({ createdAt: 1 })   // oldest -> newest
  res.render('chat', { messages })
})

// AJAX: messages newer than ?after=<ISO date>
app.get('/api/messages', async (req, res) => {
  if (!req.session.username) return res.status(401).json({ error: 'Not logged in' })
  const filter = {}
  const after = new Date(req.query.after)
  if (req.query.after && !isNaN(after)) filter.createdAt = { $gt: after }
  const messages = await Message.find(filter).sort({ createdAt: 1 })
  res.json(messages)
})

// AJAX: send a message. Sender comes from the SESSION, never from the browser.
app.post('/api/messages', async (req, res) => {
  if (!req.session.username) return res.status(401).json({ error: 'You are logged out. Log in again.' })
  const text = (req.body.text || '').trim()
  if (text.length < 1 || text.length > 500) return res.status(400).json({ error: 'Message must be 1 to 500 characters.' })
  const msg = await Message.create({ sender: req.session.username, text })
  res.status(201).json(msg)
})

// ================= SHOPPING CART (session) =================
const PRODUCTS = [ // CHANGE
  { id: 1, name: 'Notebook', price: 3.5 },
  { id: 2, name: 'Pen pack', price: 2 },
  { id: 3, name: 'Backpack', price: 25 }
]

// cart in session looks like: { "1": 2, "3": 1 }   (productId -> quantity)
function cartLines(cart) {
  return Object.entries(cart || {}).map(([id, qty]) => {
    const p = PRODUCTS.find(p => p.id === Number(id))
    return { ...p, qty, subtotal: p.price * qty }
  })
}

app.get('/shop', requireLogin, (req, res) => {
  const count = Object.values(req.session.cart || {}).reduce((a, b) => a + b, 0)
  res.render('shop', { products: PRODUCTS, count })
})

app.post('/cart/add', requireLogin, (req, res) => {
  const id = Number(req.body.productId)
  const qty = Math.max(1, parseInt(req.body.qty) || 1)
  if (!PRODUCTS.some(p => p.id === id)) return res.status(400).send('Unknown product')
  if (!req.session.cart) req.session.cart = {}
  req.session.cart[id] = (req.session.cart[id] || 0) + qty   // same product again -> add to quantity
  res.redirect('/shop')
})

app.post('/cart/remove', requireLogin, (req, res) => {
  if (req.session.cart) delete req.session.cart[req.body.productId]
  res.redirect('/cart')
})

app.post('/cart/clear', requireLogin, (req, res) => {
  req.session.cart = {}
  res.redirect('/cart')
})

app.get('/cart', requireLogin, (req, res) => {
  const lines = cartLines(req.session.cart)
  const total = lines.reduce((sum, l) => sum + l.subtotal, 0)
  res.render('cart', { lines, total })
})

// ================= COOKIES =================
app.get('/cookies', (req, res) => {
  const visits = Number(req.cookies.visits || 0) + 1
  res.cookie('visits', visits, { maxAge: 7 * 24 * 60 * 60 * 1000 })     // stays 7 days

  if (req.query.theme === 'dark' || req.query.theme === 'light') {
    res.cookie('theme', req.query.theme, { maxAge: 30 * 24 * 60 * 60 * 1000, httpOnly: true })
    return res.redirect('/cookies')
  }
  res.render('cookies', { visits, theme: req.cookies.theme || 'light', all: req.cookies })
})

app.get('/cookies/clear', (req, res) => {
  res.clearCookie('visits')
  res.clearCookie('theme')
  res.redirect('/cookies')
})

// ================= start =================
app.use((req, res) => res.status(404).send('Page not found'))
app.use((err, req, res, next) => { console.error(err); res.status(500).send('Error: ' + err.message) })

mongoose.connect(MONGO_URI)
  .then(() => {
    console.log('Connected to MongoDB')
    app.listen(3000, () => console.log('Running on http://localhost:3000'))
  })
  .catch(err => console.error('MongoDB connection error:', err.message))
