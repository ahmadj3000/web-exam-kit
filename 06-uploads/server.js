// ===== 06 FILE UPLOADS with Multer + MongoDB + EJS =====  (Lab 9)
// Files go in uploads/ (served with express.static). MongoDB stores ONLY the file names.
// Part A  /posts   : ONE photo per post  -> upload.single('photo')   (Lost & Found style, full CRUD)
// Part B  /albums  : MANY photos         -> upload.array('photos', 6) ($push $each, $pull, fetch DELETE)
// Run: npm install  ->  node server.js  ->  http://localhost:3000
const express = require('express')
const mongoose = require('mongoose')
const multer = require('multer')
const fs = require('fs')
const path = require('path')
const app = express()

const MONGO_URI = 'mongodb://127.0.0.1:27017/examdb_uploads' // CHANGE
const UPLOADS = path.join(__dirname, 'uploads')
fs.mkdirSync(UPLOADS, { recursive: true })          // make sure the folder exists

app.set('view engine', 'ejs')
app.use(express.urlencoded({ extended: true }))
app.use(express.json())
app.use(express.static('public'))
app.use('/uploads', express.static(UPLOADS))         // <img src="/uploads/<filename>">

// ================= MULTER SETUP =================
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS),
  filename: (req, file, cb) => {
    // unique name: time + random + original extension
    const ext = path.extname(file.originalname).toLowerCase()
    cb(null, Date.now() + '-' + Math.round(Math.random() * 1e6) + ext)
  }
})
const upload = multer({ storage }) // no size limit here: we check sizes ourselves so we can list nice errors

const ALLOWED = ['image/jpeg', 'image/png']
const MB = 1024 * 1024

// returns an error message for a bad file, or null if it's fine
function checkFile(file, maxMB) {
  if (!ALLOWED.includes(file.mimetype)) return `${file.originalname} is not a JPG or PNG image.`
  if (file.size > maxMB * MB) return `${file.originalname} is larger than ${maxMB} MB.`
  return null
}

function deleteFile(filename) {
  if (filename) fs.unlink(path.join(UPLOADS, filename), () => {}) // ignore "already gone"
}

// wraps a multer middleware so its errors become req.uploadError instead of crashing
function handleUpload(multerMiddleware) {
  return (req, res, next) => {
    multerMiddleware(req, res, err => {
      if (err) {
        req.uploadError = err.code === 'LIMIT_UNEXPECTED_FILE'
          ? 'You can upload at most 6 photos at once.'
          : 'Upload failed: ' + err.message
        // remove whatever was saved before the error
        ;(req.files || []).forEach(f => deleteFile(f.filename))
        if (req.file) deleteFile(req.file.filename)
        req.files = []; req.file = undefined
      }
      next()
    })
  }
}

// ================= MODELS =================
const TYPES = ['Lost', 'Found']
const Post = mongoose.model('Post', new mongoose.Schema({
  title: String,
  type: String,
  email: String,
  photo: String,                       // just the file name
  claimed: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
}))

const Album = mongoose.model('Album', new mongoose.Schema({
  name: String,
  description: String,
  photos: [{ filename: String, originalname: String, size: Number }], // array of sub-documents
  createdAt: { type: Date, default: Date.now }
}))

async function findById(Model, id) {
  if (!mongoose.isValidObjectId(id)) return null
  return Model.findById(id)
}

app.get('/', (req, res) => res.redirect('/posts'))

// =====================================================================
// PART A: ONE PHOTO PER POST  (upload.single)
// form needs:  method="POST" enctype="multipart/form-data"  and  <input type="file" name="photo">
// =====================================================================
function validatePost(body, file, photoRequired) {
  const errors = []
  const title = (body.title || '').trim()
  if (title.length < 3 || title.length > 60) errors.push('Title must be 3 to 60 characters.')
  if (!TYPES.includes(body.type)) errors.push('Choose Lost or Found.')
  if (!/^[a-z]{2,4}\d{2,3}@mail\.aub\.edu$/.test(body.email || '')) errors.push('Use your AUB e-mail, e.g. abc12@mail.aub.edu')
  if (file) {
    const fileErr = checkFile(file, 2)  // CHANGE: max MB
    if (fileErr) errors.push(fileErr)
  } else if (photoRequired) {
    errors.push('A photo is required.')
  }
  return { errors, data: { title, type: body.type, email: body.email } }
}

app.get('/posts', async (req, res) => {
  const posts = await Post.find().sort({ createdAt: -1 })
  const albums = await Album.find().sort({ createdAt: -1 })
  res.render('index', { posts, albums })
})

app.get('/posts/new', (req, res) => {
  res.render('post-form', { post: {}, errors: [], action: '/posts', heading: 'New post' })
})

app.post('/posts', handleUpload(upload.single('photo')), async (req, res) => {
  const { errors, data } = validatePost(req.body, req.file, true)
  if (req.uploadError) errors.push(req.uploadError)
  if (errors.length) {
    if (req.file) deleteFile(req.file.filename)   // invalid -> remove the file we just saved
    return res.status(400).render('post-form', { post: req.body, errors, action: '/posts', heading: 'New post' })
  }
  const post = await Post.create({ ...data, photo: req.file.filename })
  res.redirect('/posts/' + post._id)
})

app.get('/posts/:id', async (req, res) => {
  const post = await findById(Post, req.params.id)
  if (!post) return res.status(404).render('404')
  res.render('post-show', { post })
})

app.get('/posts/:id/edit', async (req, res) => {
  const post = await findById(Post, req.params.id)
  if (!post) return res.status(404).render('404')
  res.render('post-form', { post, errors: [], action: `/posts/${post._id}/edit`, heading: 'Edit post' })
})

// photo optional on edit: no new photo -> keep old one; new photo -> delete old file
app.post('/posts/:id/edit', handleUpload(upload.single('photo')), async (req, res) => {
  const post = await findById(Post, req.params.id)
  if (!post) { if (req.file) deleteFile(req.file.filename); return res.status(404).render('404') }

  const { errors, data } = validatePost(req.body, req.file, false)
  if (req.uploadError) errors.push(req.uploadError)
  if (errors.length) {
    if (req.file) deleteFile(req.file.filename)
    return res.status(400).render('post-form', { post: { ...req.body, _id: post._id, photo: post.photo }, errors, action: `/posts/${post._id}/edit`, heading: 'Edit post' })
  }
  if (req.file) {
    deleteFile(post.photo)          // remove the old file
    data.photo = req.file.filename
  }
  await Post.findByIdAndUpdate(post._id, data)
  res.redirect('/posts/' + post._id)
})

app.post('/posts/:id/claim', async (req, res) => {
  const post = await findById(Post, req.params.id)
  if (!post) return res.status(404).render('404')
  post.claimed = !post.claimed
  await post.save()
  res.redirect('/posts/' + post._id)
})

app.post('/posts/:id/delete', async (req, res) => {
  const post = await findById(Post, req.params.id)
  if (!post) return res.status(404).render('404')
  await Post.findByIdAndDelete(post._id)
  deleteFile(post.photo)            // delete the document AND its file
  res.redirect('/posts')
})

// =====================================================================
// PART B: MANY PHOTOS PER ALBUM  (upload.array)
// form needs: <input type="file" name="photos" multiple>
// =====================================================================
const MAX_PER_UPLOAD = 6
const MAX_PER_ALBUM = 12

// all-or-nothing check of a batch of files; returns list of error messages
function checkFiles(files) {
  const errors = []
  if (!files || files.length === 0) errors.push('Choose at least one photo.')
  ;(files || []).forEach(f => {
    const e = checkFile(f, 3)
    if (e) errors.push(e)
  })
  return errors
}
const toPhoto = f => ({ filename: f.filename, originalname: f.originalname, size: f.size })

app.get('/albums/new', (req, res) => {
  res.render('album-form', { album: {}, errors: [] })
})

app.post('/albums', handleUpload(upload.array('photos', MAX_PER_UPLOAD)), async (req, res) => {
  const files = req.files || []
  const name = (req.body.name || '').trim()
  const description = (req.body.description || '').trim()
  const errors = []
  if (req.uploadError) errors.push(req.uploadError)
  if (name.length < 2 || name.length > 40) errors.push('Name must be 2 to 40 characters.')
  else {
    // unique ignoring case: exact match with ^...$ and 'i'
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    if (await Album.findOne({ name: { $regex: '^' + escaped + '$', $options: 'i' } })) errors.push('An album with that name already exists.')
  }
  if (description.length > 200) errors.push('Description must be at most 200 characters.')
  if (!req.uploadError) errors.push(...checkFiles(files))

  if (errors.length) {
    files.forEach(f => deleteFile(f.filename))      // all or nothing: delete EVERY file of this upload
    return res.status(400).render('album-form', { album: req.body, errors })
  }
  const album = await Album.create({ name, description, photos: files.map(toPhoto) })
  res.redirect('/albums/' + album._id)
})

app.get('/albums/:id', async (req, res) => {
  const album = await findById(Album, req.params.id)
  if (!album) return res.status(404).render('404')
  res.render('album-show', { album, errors: [], maxPerAlbum: MAX_PER_ALBUM })
})

// add more photos: $push + $each
app.post('/albums/:id/photos', handleUpload(upload.array('photos', MAX_PER_UPLOAD)), async (req, res) => {
  const files = req.files || []
  const album = await findById(Album, req.params.id)
  if (!album) { files.forEach(f => deleteFile(f.filename)); return res.status(404).render('404') }

  const errors = req.uploadError ? [req.uploadError] : checkFiles(files)
  if (!errors.length && album.photos.length + files.length > MAX_PER_ALBUM) {
    errors.push(`An album holds at most ${MAX_PER_ALBUM} photos (it has ${album.photos.length}).`)
  }
  if (errors.length) {
    files.forEach(f => deleteFile(f.filename))
    return res.status(400).render('album-show', { album, errors, maxPerAlbum: MAX_PER_ALBUM })
  }
  await Album.updateOne({ _id: album._id }, { $push: { photos: { $each: files.map(toPhoto) } } })
  res.redirect('/albums/' + album._id)
})

// remove ONE photo: called with fetch(url, { method: 'DELETE' }) -> answers JSON
app.delete('/albums/:id/photos/:filename', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'No such album' })
  const result = await Album.updateOne(
    { _id: req.params.id },
    { $pull: { photos: { filename: req.params.filename } } }
  )
  if (result.modifiedCount === 0) return res.status(404).json({ error: 'No such photo' })
  deleteFile(req.params.filename)
  res.json({ deleted: true })
})

app.post('/albums/:id/delete', async (req, res) => {
  const album = await findById(Album, req.params.id)
  if (!album) return res.status(404).render('404')
  await Album.findByIdAndDelete(album._id)
  album.photos.forEach(p => deleteFile(p.filename))  // remove all its files
  res.redirect('/posts')
})

// ================= 404 / errors / start =================
app.use((req, res) => res.status(404).render('404'))
app.use((err, req, res, next) => {
  console.error(err)
  res.status(500).send('Something went wrong: ' + err.message)
})

mongoose.connect(MONGO_URI)
  .then(() => {
    console.log('Connected to MongoDB')
    app.listen(3000, () => console.log('Running on http://localhost:3000'))
  })
  .catch(err => console.error('MongoDB connection error:', err.message))
