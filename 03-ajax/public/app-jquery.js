// ===== AJAX with jQuery (like Lab 7 Exercise 2) =====
// $.get(url, callback)          -> quick GET
// $.ajax({ url, method, data, contentType, success, error })  -> full control

$(function () { // runs when the page is ready

  // GET categories -> one button per category (+ fill the select)
  $.get('/api/categories', function (data) {
    $('#courses').append($('<button>', { text: 'All' }).data('cat', ''))
    data.categories.forEach(function (c) {
      $('#courses').append($('<button>', { text: c }).data('cat', c))
      $('#category').append($('<option>', { text: c, value: c }))
    })
  })

  // click a category button -> mark it active -> load its items
  $('#courses').on('click', 'button', function () {
    $('#courses button').removeClass('active')
    $(this).addClass('active')
    loadItems($(this).data('cat'))
  })

  let currentCat = ''
  function loadItems(cat) {
    currentCat = cat
    $.ajax({
      url: '/api/items',
      method: 'GET',
      data: cat ? { category: cat } : {},  // becomes ?category=...
      success: function (items) {         // items is already parsed because server sent application/json
        $('#error').hide()
        const $tbody = $('tbody').empty()
        items.forEach(function (it) {
          const $tr = $('<tr>')
            .append($('<td>').text(it.id))
            .append($('<td>').text(it.title))        // .text() = safe
            .append($('<td>').text(it.category))
            .append($('<td>').text(it.done ? 'yes' : 'no'))
            .append($('<td>').append($('<button>', { text: 'Delete', class: 'del' }).data('id', it.id)))
          $tbody.append($tr.hide())
        })
        $('tbody tr:odd').addClass('stripe')
        $('tbody tr').fadeIn()
        $('#count').text(items.length + ' item(s)' + (cat ? ' for ' + cat : ''))
      },
      error: function (xhr) {
        $('#error').text('Error ' + xhr.status + ': ' + xhr.statusText).slideDown()
      }
    })
  }

  // CREATE: send JSON
  $('#addForm').on('submit', function (e) {
    e.preventDefault()
    $.ajax({
      url: '/api/items',
      method: 'POST',
      contentType: 'application/json',
      data: JSON.stringify({ title: $('#title').val(), category: $('#category').val() }),
      success: function () { $('#title').val(''); loadItems(currentCat) },
      error: function (xhr) {
        const msg = xhr.responseJSON && xhr.responseJSON.errors ? xhr.responseJSON.errors.join(' ') : xhr.statusText
        $('#error').text(msg).slideDown()
      }
    })
  })

  // DELETE (event delegation: works for rows added later)
  $('tbody').on('click', '.del', function () {
    $.ajax({
      url: '/api/items/' + $(this).data('id'),
      method: 'DELETE',
      success: function () { loadItems(currentCat) },
      error: function (xhr) { $('#error').text('Error ' + xhr.status).slideDown() }
    })
  })

  loadItems('')
})

// Q (from Lab 7): what breaks if the server sends text/plain instead of application/json?
// A: jQuery would not parse the body, so `items` would be a STRING, not an array.
//    items.forEach would crash. Fix: send JSON with res.json(), or pass dataType: 'json', or JSON.parse it yourself.
