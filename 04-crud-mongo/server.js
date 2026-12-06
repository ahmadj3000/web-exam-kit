// ===== 04 CRUD with MongoDB (Mongoose) + EJS server-rendered pages =====  (Labs 8, 9)
// Needs MongoDB running locally (MongoDB Community / Compass) OR an Atlas connection string.
// Run: npm install  ->  node server.js  ->  http://localhost:3000
//
// Routes (classic server-rendered CRUD, works without JavaScript):
//   GET  /                     list (+ ?category=  ?status=  ?q= search)
//   GET  /items/new            empty form
//   POST /items                create  (validate -> re-render form with errors + kept values)
//   GET  /items/:id            details (404 for unknown / malformed id)
//   GET  /items/:id/edit       pre-filled form
//   POST /items/:id/edit       update
//   POST /items/:id/toggle     flip a boolean
//   POST /items/:id/delete     delete
const express = require('express')
const mongoose = require('mongoose')
const app = express()

const MONGO_URI = 'mongodb://127.0.0.1:27017/examdb' // CHANGE: or 'mongodb+srv://user:pass@cluster.../examdb'
const CATEGORIES = ['Books', 'Electronics', 'Clothing', 'Other'] // CHANGE

app.set('view engine', 'ejs')
app.use(express.urlencoded({ extended: true })) // form fields -> req.body
app.use(express.static('public'))

// ---------- MODEL (schema = the shape of one document) ----------
const itemSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  category: { type: String, enum: CATEGORIES, required: true },
  price: { type: Number, min: 0 },
  description: { type: String, default: '' },
  done: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
})
const Item = mongoose.model('Item', itemSchema) // collection name becomes "items"

// ---------- VALIDATION: returns { errors: [...], data: {...cleaned...} } ----------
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
  // e-mail example:  if (!/^[a-z]{2,4}\d{2,3}@mail\.aub\.edu$/.test(body.email)) errors.push('Invalid AUB e-mail.')
  // date not in future: if (!body.date || new Date(body.date) > new Date()) errors.push('Date cannot be in the future.')
  return { errors, data }
}

// make user text safe to use inside a RegExp (so "a.b" or "(" don't break the search)
const escapeRegex = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// find by id, or null if the id is malformed / unknown
async function findItem(id) {
  if (!mongoose.isValidObjectId(id)) return null
  return Item.findById(id)
}

// ---------- LIST + FILTER + SEARCH ----------
app.get('/', async (req, res) => {
  const { category, status, q } = req.query
  const filter = {}                                    // {} = everything
  if (CATEGORIES.includes(category)) filter.category = category
  if (status === 'done') filter.done = true
  if (status === 'todo') filter.done = false
  if (q) filter.description = { $regex: escapeRegex(q), $options: 'i' } // contains, ignore case

  const items = await Item.find(filter).sort({ createdAt: -1 })   // newest first
  const doneCount = await Item.countDocuments({ ...filter, done: true })

  res.render('index', { items, doneCount, categories: CATEGORIES, category: category || '', status: status || '', q: q || '' })
})

// ---------- CREATE ----------
app.get('/items/new', (req, res) => {
  res.render('form', { item: {}, errors: [], categories: CATEGORIES, action: '/items', heading: 'New item' })
})

app.post('/items', async (req, res) => {
  const { errors, data } = validate(req.body)
  if (errors.length) {
    // re-render the SAME form with the errors and what the user typed
    return res.status(400).render('form', { item: req.body, errors, categories: CATEGORIES, action: '/items', heading: 'New item' })
  }
  const item = await Item.create(data)
  res.redirect('/items/' + item._id)
})

// ---------- READ ONE ----------
app.get('/items/:id', async (req, res) => {
  const item = await findItem(req.params.id)
  if (!item) return res.status(404).render('404')
  res.render('show', { item })
})

// ---------- UPDATE ----------
app.get('/items/:id/edit', async (req, res) => {
  const item = await findItem(req.params.id)
  if (!item) return res.status(404).render('404')
  res.render('form', { item, errors: [], categories: CATEGORIES, action: `/items/${item._id}/edit`, heading: 'Edit item' })
})

app.post('/items/:id/edit', async (req, res) => {
  const item = await findItem(req.params.id)
  if (!item) return res.status(404).render('404')
  const { errors, data } = validate(req.body)
  if (errors.length) {
    return res.status(400).render('form', { item: { ...req.body, _id: item._id }, errors, categories: CATEGORIES, action: `/items/${item._id}/edit`, heading: 'Edit item' })
  }
  await Item.findByIdAndUpdate(item._id, data)        // or: Object.assign(item, data); await item.save()
  res.redirect('/items/' + item._id)
})

app.post('/items/:id/toggle', async (req, res) => {
  const item = await findItem(req.params.id)
  if (!item) return res.status(404).render('404')
  item.done = !item.done
  await item.save()
  res.redirect('/items/' + item._id)
})

// ---------- DELETE ----------
app.post('/items/:id/delete', async (req, res) => {
  const item = await findItem(req.params.id)
  if (!item) return res.status(404).render('404')
  await Item.findByIdAndDelete(item._id)
  res.redirect('/')
})

// ---------- JSON API version of the same data (for AJAX) ----------
app.get('/api/items', async (req, res) => {
  res.json(await Item.find().sort({ createdAt: -1 }))
})

// ---------- 404 + error handler (keep LAST) ----------
app.use((req, res) => res.status(404).render('404'))
app.use((err, req, res, next) => {   // Express 5 sends errors thrown in async routes here
  console.error(err)
  res.status(500).send('Something went wrong: ' + err.message)
})

// ---------- connect, seed, then start ----------
mongoose.connect(MONGO_URI)
  .then(async () => {
    console.log('Connected to MongoDB')
    if (await Item.countDocuments() === 0) {
      await Item.insertMany([
        { title: 'Intro to Algorithms', category: 'Books', price: 45, description: 'Black hardcover, CLRS' },
        { title: 'USB-C charger', category: 'Electronics', price: 15, description: 'White 65W charger', done: true },
        { title: 'AUB hoodie', category: 'Clothing', price: 30, description: 'Black, size M' }
      ])
      console.log('Seeded 3 items')
    }
    app.listen(3000, () => console.log('Running on http://localhost:3000'))
  })
  .catch(err => console.error('MongoDB connection error:', err.message))

/* ===== MONGOOSE CHEAT SHEET =====
Model.find(filter).sort({ field: -1 }).limit(20)   -> array
Model.findById(id) / Model.findOne({ name: 'x' })   -> doc or null
Model.countDocuments(filter)
Model.create({...})  or  new Model({...}).save()
Model.findByIdAndUpdate(id, { $set: {...} }, { new: true, runValidators: true })
Model.findByIdAndDelete(id) / Model.deleteMany(filter)
Arrays:  $push: { photos: x }   $push: { photos: { $each: [a, b] } }   $pull: { photos: { filename: 'x' } }
Numbers: $inc: { views: 1 }
Filters: { price: { $gte: 10, $lte: 50 } }  { category: { $in: ['A','B'] } }  { $or: [{a:1},{b:2}] }
Case-insensitive exact: { name: { $regex: '^' + escapeRegex(name) + '$', $options: 'i' } }
*/
