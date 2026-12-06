// ===== 08 PLAIN NODE (no Express): http + fs + url =====  (Lab 7 Exercise 2 Part A)
// Only use this if the exam says "without Express". No npm install needed.
// Run: node server.js  ->  http://localhost:8080/api/courses
//                          http://localhost:8080/api/books?course=CMPS%20278
const http = require('http')
const fs = require('fs')
const path = require('path')
const url = require('url')

// books.txt: one book per line ->  title|author|course|price|condition
function readBooks(callback) {
  fs.readFile('books.txt', 'utf8', (err, data) => {
    if (err) return callback(err)
    const books = data.split('\n').map(l => l.trim()).filter(Boolean).map(line => {
      const [title, author, course, price, condition] = line.split('|')
      return { title, author, course, price: Number(price), condition }
    })
    callback(null, books)
  })
}

function sendJson(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify(obj))
}

const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg' }

const server = http.createServer((req, res) => {
  const { pathname, query } = url.parse(req.url, true)   // query = { course: 'CMPS 278' }

  if (pathname === '/api/courses') {
    return readBooks((err, books) => {
      if (err) return sendJson(res, 500, { error: 'Cannot read books' })
      const courses = [...new Set(books.map(b => b.course))].sort() // unique + sorted
      sendJson(res, 200, { courses })
    })
  }

  if (pathname === '/api/books') {
    return readBooks((err, books) => {
      if (err) return sendJson(res, 500, { error: 'Cannot read books' })
      sendJson(res, 200, { course: query.course, books: books.filter(b => b.course === query.course) })
    })
  }

  // static files from public/ (index.html by default)
  const file = path.join(__dirname, 'public', pathname === '/' ? 'index.html' : pathname)
  if (!file.startsWith(path.join(__dirname, 'public'))) { res.writeHead(403); return res.end('Forbidden') }
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' })
      return res.end('404 Not Found')
    }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' })
    res.end(data)
  })
})

server.listen(8080, () => console.log('Running on http://localhost:8080'))
