// ===== Live chat without reloading: POLLING with fetch =====
// Every 2 s ask the server "anything newer than the last message I have?"
const me = document.body.dataset.me
const chat = document.getElementById('chat')
const form = document.getElementById('sendForm')
const input = document.getElementById('text')
const errorBox = document.getElementById('error')

function lastTime() {
  const msgs = chat.querySelectorAll('.msg')
  return msgs.length ? msgs[msgs.length - 1].dataset.time : ''
}

function addMessage(m) {
  if (chat.querySelector(`[data-id="${m._id}"]`)) return // already shown
  const empty = document.getElementById('empty')
  if (empty) empty.remove()

  const div = document.createElement('div')
  div.className = 'msg ' + (m.sender === me ? 'mine' : 'theirs')
  div.dataset.time = m.createdAt
  div.dataset.id = m._id

  const sender = document.createElement('div'); sender.className = 'sender'; sender.textContent = m.sender
  const text = document.createElement('div'); text.className = 'text'; text.textContent = m.text   // textContent = safe
  const time = document.createElement('div'); time.className = 'time'; time.textContent = new Date(m.createdAt).toLocaleTimeString()

  div.append(sender, text, time)
  chat.appendChild(div)
  chat.scrollTop = chat.scrollHeight
}

function showError(msg) {
  errorBox.textContent = msg
  errorBox.style.display = msg ? 'block' : 'none'
}

async function poll() {
  try {
    const res = await fetch('/api/messages?after=' + encodeURIComponent(lastTime()))
    if (res.status === 401) return (location.href = '/login')
    const messages = await res.json()
    messages.forEach(addMessage)
  } catch (err) {
    // network hiccup: just try again next tick
  }
}

form.onsubmit = async (e) => {
  e.preventDefault()
  const text = input.value
  if (!text.trim()) return showError('Message cannot be empty.')
  try {
    const res = await fetch('/api/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text })
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error)
    input.value = ''         // clear ONLY after success (unsent text is kept on failure)
    showError('')
    addMessage(data)
  } catch (err) {
    showError('Not sent: ' + err.message)
  }
}

chat.scrollTop = chat.scrollHeight
setInterval(poll, 2000)
