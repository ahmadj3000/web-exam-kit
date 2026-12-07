// ===== 06 FILE UPLOADS with Multer + MongoDB + EJS =====  (Lab 9)
// Files go in uploads/ (served with express.static). MongoDB stores ONLY the file names.
// Part A  /posts   : ONE photo per post  -> upload.single('photo')   (Lost & Found style, full CRUD)
// Part B  /albums  : MANY photos         -> upload.array('photos', 6) ($push $each, $pull, fetch DELETE)
// Run: npm install  ->  node server.js  ->  http://localhost:3000
const express = require('express')
const mongoose = require('mongoose')   // MongoDB only (this template's database) - NOT part of the upload feature
const app = express()

const MONGO_URI = 'mongodb://127.0.0.1:27017/examdb_uploads' // CHANGE

app.set('view engine', 'ejs')
app.use(express.urlencoded({ extended: true }))
app.use(express.json())
app.use(express.static('public'))

// ##### [BORROW: UPLOAD] START ##########################################################
// Copy this WHOLE block when a question needs ANY file upload (one or many files).
// Paste it in YOUR server.js right after your app.use(...) lines.  Then: npm install multer
const multer = require('multer')
const fs = require('fs')
const path = require('path')

const UPLOADS = path.join(__dirname, 'uploads')
fs.mkdirSync(UPLOADS, { recursive: true })          // make sure the folder exists
app.use('/uploads', express.static(UPLOADS))         // lets <img src="/uploads/<filename>"> load the file

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS),
  filename: (req, file, cb) => {
    // unique name: time + random + original extension
    const ext = path.extname(file.originalname).toLowerCase()
    cb(null, Date.now() + '-' + Math.round(Math.random() * 1e6) + ext)
  }
})
const upload = multer({ storage }) // no size limit here: we check sizes ourselves so we can list nice errors

const ALLOWED = ['image/jpeg', 'image/png']        // CHANGE: allowed types (e.g. add 'application/pdf')
const MB = 1024 * 1024

// returns an error message for a bad file, or null if it's fine.   use: checkFile(req.file, 2)
function checkFile(file, maxMB) {
  if (!ALLOWED.includes(file.mimetype)) return `${file.originalname} is not a JPG or PNG image.`
  if (file.size > maxMB * MB) return `${file.originalname} is larger than ${maxMB} MB.`
  return null
}

// deletes a file from uploads/ (ignores "already gone").   use: deleteFile(req.file.filename)
function deleteFile(filename) {
  if (filename) fs.unlink(path.join(UPLOADS, filename), () => {})
}
// ##### [BORROW: UPLOAD] END ############################################################

// ##### [BORROW: UPLOAD-ERRORS] START (OPTIONAL) ########################################
// Turns multer's own errors (e.g. too many files) into req.uploadError instead of a crash.
// If you copy it: use handleUpload(upload.single('x')) on routes.  If not: use upload.single('x') directly
// and delete the `if (req.uploadError) ...` lines from the routes you borrow.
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
// ##### [BORROW: UPLOAD-ERRORS] END ######################################################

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

// ---------- READ ALL (list) ----------
app.get('/posts', async (req, res) => {
  const posts = await Post.find().sort({ createdAt: -1 })
  const albums = await Album.find().sort({ createdAt: -1 })
  res.render('index', { posts, albums })
})

// ---------- CREATE: show empty form ----------
app.get('/posts/new', (req, res) => {
  res.render('post-form', { post: {}, errors: [], action: '/posts', heading: 'New post' })
})

// ##### [BORROW: UPLOAD-ONE create] ######################################################
// Merge into YOUR create route (don't copy the route itself):
//   1. add upload.single('photo') before async   (name = the <input type="file" name="...">)
//   2. after your validate(): if (!req.file) errors.push('A photo is required.')
//                             else { const e = checkFile(req.file, 2); if (e) errors.push(e) }
//   3. in the `if (errors.length)` block, FIRST line: if (req.file) deleteFile(req.file.filename)
//   4. save req.file.filename in your INSERT / create (the column that holds the file name)
// ---------- CREATE: save new post + photo ----------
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

// ---------- READ ONE (details) ----------
app.get('/posts/:id', async (req, res) => {
  const post = await findById(Post, req.params.id)
  if (!post) return res.status(404).render('404')
  res.render('post-show', { post })
})

// ---------- EDIT: show pre-filled form ----------
app.get('/posts/:id/edit', async (req, res) => {
  const post = await findById(Post, req.params.id)
  if (!post) return res.status(404).render('404')
  res.render('post-form', { post, errors: [], action: `/posts/${post._id}/edit`, heading: 'Edit post' })
})

// ##### [BORROW: UPLOAD-ONE edit] ########################################################
// ---------- EDIT: save changes (+ maybe new photo) ----------
// photo optional on edit: no new photo -> keep old one; new photo -> delete old file
// Merge into YOUR edit route:
//   1. add upload.single('photo') before async  (the shared form is multipart now, so edit NEEDS it)
//   2. not found -> if (req.file) deleteFile(req.file.filename) before the 404
//   3. if (req.file) { const e = checkFile(req.file, 2); if (e) errors.push(e) }   (no "required" here)
//   4. errors -> if (req.file) deleteFile(req.file.filename) before re-rendering
//   5. let cover = item.cover; if (req.file) { deleteFile(item.cover); cover = req.file.filename }
//      then put `cover` in your UPDATE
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

// ---------- UPDATE one field (toggle claimed) ----------
app.post('/posts/:id/claim', async (req, res) => {
  const post = await findById(Post, req.params.id)
  if (!post) return res.status(404).render('404')
  post.claimed = !post.claimed
  await post.save()
  res.redirect('/posts/' + post._id)
})

// ---------- DELETE post + its photo file ----------
app.post('/posts/:id/delete', async (req, res) => {
  const post = await findById(Post, req.params.id)
  if (!post) return res.status(404).render('404')
  await Post.findByIdAndDelete(post._id)
  deleteFile(post.photo)            // [BORROW: UPLOAD-ONE delete] after deleting the row, delete its file too
  res.redirect('/posts')
})

// =====================================================================
// PART B: MANY PHOTOS PER ALBUM  (upload.array)
// form needs: <input type="file" name="photos" multiple>
// =====================================================================
const MAX_PER_UPLOAD = 6
const MAX_PER_ALBUM = 12

// all-or-nothing check of a batch of files; returns list of error messages
// ##### [BORROW: UPLOAD-MANY] (several files per record) ##################################
// route: upload.array('photos', 6)  -> req.files (array).  Form: <input type="file" name="photos" multiple>
// MySQL: store photos in a SEPARATE table (record_id, filename, originalname, size), one row per file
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

// ---------- CREATE album: show empty form ----------
app.get('/albums/new', (req, res) => {
  res.render('album-form', { album: {}, errors: [] })
})

// ---------- CREATE album: save + photos ----------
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

// ---------- READ ONE album (details) ----------
app.get('/albums/:id', async (req, res) => {
  const album = await findById(Album, req.params.id)
  if (!album) return res.status(404).render('404')
  res.render('album-show', { album, errors: [], maxPerAlbum: MAX_PER_ALBUM })
})

// ---------- UPDATE album: add photos ----------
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

// ##### [BORROW: DELETE-WITHOUT-RELOAD] server side (browser side: views/album-show.ejs <script>) #####
// ---------- UPDATE album: remove one photo (AJAX) ----------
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

// ---------- DELETE album + all its files ----------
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