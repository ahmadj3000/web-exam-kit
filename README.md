# Web exam kit (CMPS 278)

Copy-paste templates for the exam: **CRUD · state management · AJAX · files**.
Every folder is a small app that runs on its own. Lines marked `// CHANGE` are the ones you usually edit.

## Run any folder

```
cd 04-crud-mongo
npm install        # once (creates node_modules)
node server.js     # Ctrl+C to stop, run again after every change
```

Optional: `npx nodemon server.js` restarts by itself on every save.

## "The exam asks for X" → copy from here

| Exam asks for… | Folder / file | What to copy |
|---|---|---|
| Start a server, routes, `req.query` / `req.params` / `req.body` | `01-express-basics/server.js` | the whole skeleton |
| 404 for unknown routes | any `server.js` | the `app.use((req,res)=>res.status(404)...)` at the bottom |
| Read / append / rewrite / delete a **text file** | `02-files-fs/server.js` | `readList`, `/add`, `/remove`, `/clear` |
| Read / write a **JSON file** | `02-files-fs/server.js`, `03-ajax/server.js` | `readJson` / `load()` + `save()` |
| Log every request to a file | `02-files-fs/server.js` | the first `app.use` |
| A **JSON API** (GET/POST/PUT/DELETE) | `03-ajax/server.js` | `/api/items` routes |
| Page that loads data **without reloading** (fetch) | `03-ajax/public/app.js` | `api()`, `loadItems()`, `render()` |
| Same with **jQuery** (`$.get`, `$.ajax`, fadeIn, slideDown) | `03-ajax/public/app-jquery.js` | whole file |
| Fetch a **3rd-party API** with a fallback URL, filter/sort/toggle cards, progress bar, random pick, image loading text | `03-ajax/public/external.js` | `fetchJson()`, `render()`, `surprise()` |
| Client-side **state** (filter, sort, counts) | `03-ajax/public/app.js` | `items` array + `render()` |
| **CRUD with MongoDB** + EJS (list, create, show, edit, delete) | `04-crud-mongo` | whole app |
| Server validation, show errors, **keep typed values** | `04-crud-mongo/server.js` + `views/form.ejs` | `validate()` + the `if (errors.length)` blocks |
| Filter with links `/?category=Books` | `04-crud-mongo/views/index.ejs` + `/` route | `filter` object |
| Case-insensitive **search** | `04-crud-mongo` `/` route | `$regex` + `$options: 'i'` |
| Malformed / unknown id → 404 | `04-crud-mongo/server.js` | `findItem()` with `isValidObjectId` |
| Delete / toggle with a **POST form** (works without JS) | `04-crud-mongo/views/show.ejs` | the small `<form method="POST">` |
| **CRUD with MySQL**, parameterized `?` queries | `05-crud-mysql` | whole app |
| Dynamic WHERE (several optional filters) in SQL | `05-crud-mysql/server.js` `/` route | `where[]` + `params[]` |
| One-to-many (history / activity / moves) + ON DELETE CASCADE | `05-crud-mysql` | `activity` table + `logActivity()` |
| Upload **one** file (`upload.single`) + validate type/size + delete on error | `06-uploads/server.js` Part A | `storage`, `checkFile`, `/posts` routes |
| Edit with **optional new photo** (delete old file) | `06-uploads/server.js` | `POST /posts/:id/edit` |
| Upload **many** files (`upload.array`), all-or-nothing | `06-uploads/server.js` Part B | `POST /albums` |
| `$push` + `$each`, `$pull` | `06-uploads/server.js` | add photos / delete photo routes |
| Delete with `fetch(url, {method:'DELETE'})` → JSON | `06-uploads/views/album-show.ejs` + route | `<script>` at bottom |
| Show images from uploads | `06-uploads` | `app.use('/uploads', express.static(...))` + `<img src="/uploads/<%= name %>">` |
| **Login / logout** with session | `07-sessions-cookies/server.js` | session setup, `/login`, `/logout`, `requireLogin` |
| Username available in every page | `07-sessions-cookies/server.js` | `res.locals.username` middleware |
| **Shopping cart** in session | `07-sessions-cookies/server.js` | `/cart/*` routes |
| **Cookies** (counter, preference) | `07-sessions-cookies/server.js` | `/cookies` route |
| **Chat / live updates** without reload (polling) | `07-sessions-cookies/public/chat.js` + `/api/messages` | `poll()` + `setInterval` |
| Plain Node **without Express** (`http`, `url.parse`) | `08-plain-node-http/server.js` | whole file |

## Setup checklist (do this BEFORE the exam)

- [ ] `npm install` in every folder **while you have internet**. If the exam has no internet, copy a whole folder (with `node_modules`) instead of starting from zero.
- [ ] MongoDB: install MongoDB Community Server + Compass, check it runs on `mongodb://127.0.0.1:27017`. Or put your Atlas string in `MONGO_URI`.
- [ ] MySQL: XAMPP or MySQL Server running; set `user` / `password` in `05-crud-mysql/server.js`.
- [ ] Run each folder once and click around.
- [ ] jQuery: `03-ajax/public/jquery.html` loads it from a CDN. Offline? download `jquery.min.js` into `public/`.

## Gotchas that cost marks

- Form with a file needs `enctype="multipart/form-data"`, and the input `name` must match `upload.single('photo')` / `upload.array('photos', 6)`.
- Forms only send GET and POST. For PUT/DELETE use `fetch` (or do `POST /items/:id/delete`).
- `req.body` is empty? You forgot `express.urlencoded(...)` (forms) or `express.json()` (fetch with JSON).
- Query values are always **strings**: `Number(req.query.age)`.
- Use `<%= %>` (escaped) for user text in EJS and `textContent` in JS. Never `innerHTML` with user text.
- After a failed validation, `render` the form again (keep values); after success, `redirect`.
- Only ONE `res.send/json/render/redirect` per request; use `return res....` inside `if`s.
- AJAX doesn't work from a file opened by double-click (`file://`). Open `http://localhost:3000`.
- Port already in use (`EADDRINUSE`)? Another server is still running: stop it, or change the port.
- These templates use Express 5 (`npm install express` gives v5). Errors thrown in `async` routes go to the error handler automatically. On Express 4 wrap async routes in try/catch.

## Regex cheat sheet (Lab 7 style validation)

```js
/^[A-Za-z0-9][A-Za-z0-9 :,'&.-]{1,59}$/       // title 2–60 chars, starts with letter/digit
/(.)\1\1/                                    // same char 3 times in a row (backreference) -> reject if it matches
/^97[89](-?\d){10}$/                         // ISBN: 978/979 + 10 digits, optional dash before each
/^[A-Z]{4} \d{3}[A-Z]?$/                     // course: CMPS 278 or CMPS 278L
/^[1-9]\d{0,2}(\.\d{2})?$/                   // price 1–999, optional exactly 2 decimals
/^(new|like new|good|fair)$/i                // one of several words, any case
/^[a-z]{2,4}\d{2,3}@mail\.aub\.edu$/         // AUB e-mail
/^\+961(3|70|71|76|78|79|81)\d{6}$/          // Lebanese mobile
```

Use: `pattern.test(value)` → true/false. Capitalize every word: `s.replace(/\b\w/g, c => c.toUpperCase())`.

jQuery live validation:

```js
const patterns = { title: /.../, isbn: /.../ }            // keyed by input id
$('input').on('keyup blur', function () {
  const ok = patterns[this.id].test($(this).val())
  $(this).toggleClass('good', ok).toggleClass('bad', !ok)
  $(this).next().text(ok ? '✓' : '✗ hint here')
})
```
