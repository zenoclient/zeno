/* KhoFile — giao diện và tương tác */

(function () {
  'use strict';

  var store = window.KhoStore;
  var LIMITS = store.LIMITS;

  /* ---------- Tiện ích DOM ---------- */

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var ICONS = {
    upload: '<path d="M12 16V4"/><path d="M7 9l5-5 5 5"/><path d="M4 20h16"/>',
    download: '<path d="M12 4v12"/><path d="M7 11l5 5 5-5"/><path d="M4 20h16"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18z"/>',
    trash: '<path d="M4 7h16"/><path d="M9 7V5h6v2"/><path d="M6 7l1 13h10l1-13"/>',
    x: '<path d="M6 6l12 12"/><path d="M18 6L6 18"/>',
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M21 16l-5-5-9 9"/>',
    video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3z"/>',
    audio: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
    archive: '<rect x="4" y="4" width="16" height="4" rx="1"/><path d="M6 8v10a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
    code: '<path d="M8 8l-4 4 4 4"/><path d="M16 8l4 4-4 4"/><path d="M13 6l-2 12"/>',
    sheet: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18"/><path d="M9 10v10"/>',
    doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6"/><path d="M9 17h4"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 20a8 8 0 0 1 16 0"/>',
    logout: '<path d="M15 12H4"/><path d="M8 8l-4 4 4 4"/><path d="M12 4h6a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5"/><path d="M12 16.5v.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8v.01"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>',
    chevron: '<path d="M6 9l6 6 6-6"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'
  };

  function icon(name, size) {
    var s = size || 18;
    return '<svg class="ic" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[name] + '</svg>';
  }

  /* ---------- Phân loại file ---------- */

  var EXT_KIND = {
    jpg: 'image', jpeg: 'image', png: 'image', gif: 'image', webp: 'image', svg: 'image', bmp: 'image', avif: 'image',
    mp4: 'video', webm: 'video', mov: 'video', mkv: 'video', avi: 'video',
    mp3: 'audio', wav: 'audio', ogg: 'audio', m4a: 'audio', flac: 'audio',
    pdf: 'pdf', doc: 'doc', docx: 'doc', txt: 'doc', md: 'doc', rtf: 'doc', odt: 'doc', ppt: 'doc', pptx: 'doc',
    xls: 'sheet', xlsx: 'sheet', csv: 'sheet', ods: 'sheet',
    zip: 'archive', rar: 'archive', '7z': 'archive', tar: 'archive', gz: 'archive',
    js: 'code', ts: 'code', json: 'code', html: 'code', css: 'code', xml: 'code', py: 'code',
    java: 'code', sql: 'code', yml: 'code', yaml: 'code', php: 'code', c: 'code', cpp: 'code'
  };

  var KIND_ICON = {
    image: 'image', video: 'video', audio: 'audio', pdf: 'file',
    doc: 'doc', sheet: 'sheet', archive: 'archive', code: 'code', other: 'file'
  };

  var KIND_GROUP = {
    image: 'image', video: 'video', audio: 'audio', pdf: 'doc',
    doc: 'doc', sheet: 'doc', archive: 'archive', code: 'code', other: 'other'
  };

  var TYPE_FILTERS = [
    { id: 'all', label: 'Tất cả' },
    { id: 'image', label: 'Ảnh' },
    { id: 'video', label: 'Video' },
    { id: 'audio', label: 'Âm thanh' },
    { id: 'doc', label: 'Tài liệu' },
    { id: 'archive', label: 'Tệp nén' },
    { id: 'code', label: 'Mã nguồn' },
    { id: 'other', label: 'Khác' }
  ];

  var SORTS = [
    { id: 'new', label: 'Mới nhất' },
    { id: 'downloads', label: 'Nhiều lượt tải nhất' },
    { id: 'size', label: 'Dung lượng lớn nhất' },
    { id: 'name', label: 'Tên A → Z' }
  ];

  var TEXT_EXT = ['txt', 'md', 'json', 'csv', 'xml', 'js', 'ts', 'css', 'html', 'yml', 'yaml', 'sql', 'py', 'log'];

  function extOf(name) {
    var match = /\.([a-z0-9]{1,8})$/i.exec(name || '');
    return match ? match[1].toLowerCase() : '';
  }

  function extLabel(name) {
    var ext = extOf(name);
    return ext ? ext.toUpperCase() : 'FILE';
  }

  function kindOf(file) {
    var mime = String(file.mime || '').toLowerCase();
    if (mime.indexOf('image/') === 0) return 'image';
    if (mime.indexOf('video/') === 0) return 'video';
    if (mime.indexOf('audio/') === 0) return 'audio';
    if (mime === 'application/pdf') return 'pdf';
    var byExt = EXT_KIND[extOf(file.name)];
    if (byExt) return byExt;
    if (mime.indexOf('text/') === 0) return 'doc';
    if (mime.indexOf('zip') !== -1 || mime.indexOf('compressed') !== -1 || mime.indexOf('tar') !== -1) return 'archive';
    if (mime.indexOf('spreadsheet') !== -1 || mime.indexOf('excel') !== -1 || mime.indexOf('csv') !== -1) return 'sheet';
    if (mime.indexOf('word') !== -1 || mime.indexOf('document') !== -1) return 'doc';
    return 'other';
  }

  function isTextLike(file) {
    var mime = String(file.mime || '').toLowerCase();
    if (mime.indexOf('text/') === 0) return true;
    if (mime === 'application/json' || mime === 'application/xml' || mime === 'application/javascript') return true;
    return TEXT_EXT.indexOf(extOf(file.name)) !== -1;
  }

  /* ---------- Định dạng ---------- */

  function fmtSize(bytes) {
    if (!bytes) return '0 B';
    var units = ['B', 'KB', 'MB', 'GB'];
    var i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    var v = bytes / Math.pow(1024, i);
    return (i === 0 ? v : v.toFixed(v < 10 ? 1 : 0)) + ' ' + units[i];
  }

  function fmtNumber(n) {
    return new Intl.NumberFormat('vi-VN').format(n || 0);
  }

  function fmtDate(ms) {
    var diff = Math.round((Date.now() - ms) / 1000);
    if (diff < 60) return 'vừa xong';
    if (diff < 3600) return Math.floor(diff / 60) + ' phút trước';
    if (diff < 86400) return Math.floor(diff / 3600) + ' giờ trước';
    if (diff < 604800) return Math.floor(diff / 86400) + ' ngày trước';
    return new Intl.DateTimeFormat('vi-VN').format(new Date(ms));
  }

  function fmtFullDate(ms) {
    return new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(ms));
  }

  function fold(value) {
    return String(value || '').toLowerCase().normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd');
  }

  function searchKey(value) {
    return fold(value).replace(/[^a-z0-9]+/g, '');
  }

  function initials(name) {
    var parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2);
    return parts[parts.length - 2].charAt(0) + parts[parts.length - 1].charAt(0);
  }

  /* ---------- Trạng thái ---------- */

  var state = {
    ready: false,
    view: 'landing',
    user: null,
    userId: null,
    publicFiles: [], publicLoading: false, publicLoaded: false, publicError: '',
    myFiles: [], myLoading: false, myLoaded: false, myError: '',
    filters: { explore: { q: '', type: 'all', sort: 'new' }, mine: { q: '', type: 'all', sort: 'new' } },
    uploads: [],
    pendingUploads: 0,
    uploadPublic: true,
    detailFile: null,
    authNote: '',
    authReturnFile: null,
    lastFocus: null,
    objectUrls: []
  };

  var uploadSeq = 0;

  /* ---------- Thanh trên ---------- */

  function renderNav() {
    var nav = $('#nav');
    if (!nav) return;
    var items = [{ id: 'landing', label: 'Trang chủ' }, { id: 'explore', label: 'Khám phá' }];
    if (state.user) items.push({ id: 'mine', label: 'File của tôi' });
    nav.innerHTML = items.map(function (item) {
      var active = state.view === item.id;
      return '<button class="nav__link' + (active ? ' is-active' : '') + '" type="button" data-action="go-' + item.id + '"' +
        (active ? ' aria-current="page"' : '') + '>' + item.label + '</button>';
    }).join('') + (state.user ? '' :
      '<div class="nav__auth">' +
        '<button class="btn btn--ghost" type="button" data-action="login">Đăng nhập</button>' +
        '<button class="btn btn--primary" type="button" data-action="register">Tạo tài khoản</button>' +
      '</div>');
  }

  function renderAuthArea() {
    var el = $('#authArea');
    if (!el) return;
    if (!state.ready) {
      el.innerHTML = '<span class="skel" style="width:132px;height:36px;border-radius:8px"></span>';
      return;
    }
    if (!state.user) {
      el.innerHTML = '<button class="btn btn--ghost" type="button" data-action="login">Đăng nhập</button>' +
        '<button class="btn btn--primary" type="button" data-action="register">Tạo tài khoản</button>';
      return;
    }
    var u = state.user;
    el.innerHTML = '<div class="usermenu">' +
      '<button class="usermenu__btn" type="button" data-action="toggle-menu" aria-haspopup="true" aria-expanded="false">' +
        '<span class="avatar">' + esc(initials(u.name)) + '</span>' +
        '<span class="usermenu__name">' + esc(u.name) + '</span>' + icon('chevron', 16) +
      '</button>' +
      '<div class="usermenu__panel" role="menu" hidden>' +
        '<div class="usermenu__head"><strong>' + esc(u.name) +
          (u.role === 'admin' ? ' <span class="chip chip--public">Quản trị</span>' : '') +
          '</strong><span>' + esc(u.email) + '</span></div>' +
        '<button type="button" role="menuitem" data-action="go-mine">' + icon('folder') + 'File của tôi</button>' +
        '<button type="button" role="menuitem" data-action="account">' + icon('user') + 'Tài khoản</button>' +
        '<button type="button" role="menuitem" data-action="logout">' + icon('logout') + 'Đăng xuất</button>' +
      '</div></div>';
  }

  function toggleUserMenu(btn) {
    var panel = $('.usermenu__panel');
    if (!panel) return;
    var willOpen = panel.hidden;
    panel.hidden = !willOpen;
    btn.setAttribute('aria-expanded', String(willOpen));
  }

  function closeUserMenu() {
    var panel = $('.usermenu__panel');
    if (panel && !panel.hidden) {
      panel.hidden = true;
      var btn = $('.usermenu__btn');
      if (btn) btn.setAttribute('aria-expanded', 'false');
    }
  }

  function toggleNav(btn) {
    var nav = $('#nav');
    var willOpen = !nav.classList.contains('is-open');
    nav.classList.toggle('is-open', willOpen);
    btn.setAttribute('aria-expanded', String(willOpen));
  }

  function closeNav() {
    var nav = $('#nav');
    if (nav && nav.classList.contains('is-open')) {
      nav.classList.remove('is-open');
      var btn = $('#navToggle');
      if (btn) btn.setAttribute('aria-expanded', 'false');
    }
  }

  /* ---------- Bộ lọc ---------- */

  function filterStripHtml(prefix) {
    return '<div class="search">' + icon('search') +
      '<input type="search" id="' + prefix + 'Search" placeholder="Tìm theo tên file hoặc người đăng" aria-label="Tìm file">' +
      '</div>' +
      '<div class="chips" id="' + prefix + 'Types" role="group" aria-label="Lọc theo loại file">' +
      TYPE_FILTERS.map(function (t) {
        return '<button class="filterchip" type="button" data-type="' + t.id + '">' + t.label + '</button>';
      }).join('') +
      '</div>' +
      '<label class="sort"><span class="sr">Sắp xếp theo</span><select class="select" id="' + prefix + 'Sort">' +
      SORTS.map(function (s) { return '<option value="' + s.id + '">' + s.label + '</option>'; }).join('') +
      '</select></label>';
  }

  function renderChips(prefix) {
    var box = $('#' + prefix + 'Types');
    if (!box) return;
    var active = state.filters[prefix].type;
    $$('.filterchip', box).forEach(function (chip) {
      var on = chip.getAttribute('data-type') === active;
      chip.classList.toggle('is-active', on);
      chip.setAttribute('aria-pressed', String(on));
    });
  }

  function applyFilters(files, filters) {
    var q = searchKey(filters.q);
    var out = files.filter(function (file) {
      if (filters.type !== 'all' && KIND_GROUP[kindOf(file)] !== filters.type) return false;
      if (!q) return true;
      return searchKey(file.name).indexOf(q) !== -1 || searchKey(file.ownerName).indexOf(q) !== -1;
    });
    out.sort(function (a, b) {
      if (filters.sort === 'downloads') return (b.downloads - a.downloads) || (b.createdAt - a.createdAt);
      if (filters.sort === 'size') return b.size - a.size;
      if (filters.sort === 'name') return a.name.localeCompare(b.name, 'vi');
      return b.createdAt - a.createdAt;
    });
    return out;
  }

  function clearFilters(scope) {
    state.filters[scope] = { q: '', type: 'all', sort: 'new' };
    var search = $('#' + scope + 'Search');
    var sort = $('#' + scope + 'Sort');
    if (search) search.value = '';
    if (sort) sort.value = 'new';
    renderChips(scope);
    renderList(scope);
  }

  /* ---------- Danh sách file ---------- */

  function chipPublic() {
    return '<span class="chip chip--public">' + icon('globe', 12) + 'Công khai</span>';
  }

  function chipPrivate() {
    return '<span class="chip chip--private">' + icon('lock', 12) + 'Riêng tư</span>';
  }

  function rowHtml(file, isMine) {
    var kind = kindOf(file);
    var locked = !state.user;
    var downloadLabel = locked ? 'Đăng nhập để tải xuống' : 'Tải xuống';
    return '<li class="row">' +
      '<button class="row__main" type="button" data-action="open" data-id="' + esc(file.id) + '">' +
        '<span class="ftype ftype--' + kind + '">' + icon(KIND_ICON[kind]) + '</span>' +
        '<span class="row__text">' +
          '<span class="row__name">' + esc(file.name) + '</span>' +
          '<span class="row__sub"><span class="mono">' + esc(extLabel(file.name)) + '</span> · ' +
            fmtSize(file.size) + ' · ' + esc(fmtDate(file.createdAt)) + '</span>' +
        '</span>' +
      '</button>' +
      (isMine ? '' : '<span class="row__owner">' + esc(file.ownerName) + '</span>') +
      '<span class="row__num">' + fmtNumber(file.downloads) + '</span>' +
      (isMine ? '<span class="row__status">' + (file.isPublic ? chipPublic() : chipPrivate()) + '</span>' : '') +
      '<span class="row__actions">' +
        '<button class="iconbtn" type="button" data-action="download" data-id="' + esc(file.id) + '" aria-label="' + downloadLabel + '" title="' + downloadLabel + '">' +
          icon(locked ? 'lock' : 'download') + '</button>' +
        '<button class="iconbtn" type="button" data-action="share" data-id="' + esc(file.id) + '" aria-label="Sao chép link chia sẻ" title="Sao chép link chia sẻ">' +
          icon('link') + '</button>' +
      '</span>' +
    '</li>';
  }

  function rowheadHtml(isMine) {
    return '<div class="rowhead ' + (isMine ? 'rowhead--mine' : 'rowhead--public') + '" aria-hidden="true">' +
      '<span>Tên file</span>' +
      (isMine ? '' : '<span>Người đăng</span>') +
      '<span class="ta-r">Lượt tải</span>' +
      (isMine ? '<span>Trạng thái</span>' : '') +
      '<span></span></div>';
  }

  function skeletonHtml() {
    var html = '';
    for (var i = 0; i < 5; i++) html += '<div class="skel skel--row"></div>';
    return html;
  }

  function errorHtml(message, scope) {
    return '<div class="state"><div class="state__ic">' + icon('alert', 22) + '</div>' +
      '<p class="state__title">Không tải được danh sách file</p>' +
      '<p class="state__text">' + esc(message) + '</p>' +
      '<button class="btn btn--secondary btn--sm" type="button" data-action="retry" data-scope="' + scope + '">Thử lại</button></div>';
  }

  function emptyHtml(isMine, hasData) {
    if (isMine && !hasData) {
      return '<div class="state"><div class="state__ic">' + icon('folder', 22) + '</div>' +
        '<p class="state__title">Kho của bạn còn trống</p>' +
        '<p class="state__text">Kéo thả file vào ô phía trên để tải lên. File sẽ nằm ở đây.</p></div>';
    }
    if (hasData) {
      return '<div class="state"><div class="state__ic">' + icon('search', 22) + '</div>' +
        '<p class="state__title">Không có file phù hợp</p>' +
        '<p class="state__text">Thử từ khóa khác hoặc bỏ bộ lọc đang chọn.</p>' +
        '<button class="btn btn--secondary btn--sm" type="button" data-action="clear-filters" data-scope="' + (isMine ? 'mine' : 'explore') + '">Bỏ bộ lọc</button></div>';
    }
    return '<div class="state"><div class="state__ic">' + icon('folder', 22) + '</div>' +
      '<p class="state__title">Chưa có file công khai nào</p>' +
      '<p class="state__text">Khi thành viên tải lên và để công khai, file sẽ hiện ở đây.</p></div>';
  }

  function renderList(scope) {
    var panel = $('#' + scope + 'Panel');
    if (!panel) return;
    var isMine = scope === 'mine';
    var data = isMine ? state.myFiles : state.publicFiles;
    var loading = isMine ? state.myLoading : state.publicLoading;
    var error = isMine ? state.myError : state.publicError;
    var count = $('#' + scope + 'Count');

    if (loading) {
      panel.innerHTML = skeletonHtml();
      if (count) count.textContent = '';
      return;
    }
    if (error) {
      panel.innerHTML = errorHtml(error, scope);
      if (count) count.textContent = '';
      return;
    }

    var files = applyFilters(data, state.filters[scope]);
    if (count) {
      count.textContent = !data.length ? '' :
        (files.length === data.length ? data.length + ' file' : files.length + ' / ' + data.length + ' file');
    }
    if (!files.length) {
      panel.innerHTML = emptyHtml(isMine, !!data.length);
      return;
    }
    panel.innerHTML = rowheadHtml(isMine) +
      '<ul class="rows ' + (isMine ? 'rows--mine' : 'rows--public') + '">' +
      files.map(function (f) { return rowHtml(f, isMine); }).join('') + '</ul>';
  }

  function renderLandingRecent() {
    var box = $('#landingRecent');
    if (!box) return;
    if (state.publicLoading) { box.innerHTML = skeletonHtml(); return; }
    if (state.publicError) { box.innerHTML = errorHtml(state.publicError, 'explore'); return; }
    if (!state.publicFiles.length) { box.innerHTML = emptyHtml(false, false); return; }
    box.innerHTML = '<ul class="rows rows--public">' +
      state.publicFiles.slice(0, 5).map(function (f) { return rowHtml(f, false); }).join('') + '</ul>';
  }

  function renderUsage() {
    var el = $('#mineUsage');
    if (!el) return;
    var used = state.myFiles.reduce(function (sum, f) { return sum + f.size; }, 0);
    var pct = Math.min(100, Math.round(used / LIMITS.maxTotal * 100));
    el.innerHTML = '<div class="usage__top"><span>Đã dùng</span>' +
      '<span class="mono">' + fmtSize(used) + ' / ' + fmtSize(LIMITS.maxTotal) + '</span></div>' +
      '<div class="bar"><div class="bar__fill" style="width:' + pct + '%"></div></div>';
  }

  function renderQueue() {
    var box = $('#uploadQueue');
    if (!box) return;
    box.innerHTML = state.uploads.map(function (item) {
      var pct = item.status === 'done' ? 100 : item.progress;
      var statusIcon = item.status === 'done' ? icon('check', 16) :
        (item.status === 'error' ? icon('alert', 16) : pct + '%');
      return '<div class="qitem' + (item.status === 'error' ? ' qitem--error' : '') + '">' +
        '<div class="qitem__info"><span class="qitem__name">' + esc(item.name) + '</span>' +
          (item.error ? '<span class="qitem__err">' + esc(item.error) + '</span>' : '') + '</div>' +
        '<div class="bar"><div class="bar__fill" style="width:' + pct + '%"></div></div>' +
        '<span class="qitem__pct">' + statusIcon + '</span>' +
      '</div>';
    }).join('');
  }

  /* ---------- Tải dữ liệu ---------- */

  function loadPublic() {
    state.publicLoading = true;
    state.publicError = '';
    renderList('explore');
    renderLandingRecent();
    store.listPublic().then(function (files) {
      state.publicFiles = files;
      state.publicLoaded = true;
      state.publicLoading = false;
      renderList('explore');
      renderLandingRecent();
    }).catch(function (err) {
      state.publicLoading = false;
      state.publicError = err.message || 'Không tải được danh sách file công khai.';
      renderList('explore');
      renderLandingRecent();
    });
  }

  function loadMine() {
    if (!state.user) return;
    state.myLoading = true;
    state.myError = '';
    renderList('mine');
    store.listMine().then(function (files) {
      state.myFiles = files;
      state.myLoaded = true;
      state.myLoading = false;
      renderList('mine');
      renderUsage();
    }).catch(function (err) {
      state.myLoading = false;
      state.myError = err.message || 'Không tải được kho file của bạn.';
      renderList('mine');
    });
  }

  function reloadLists() {
    state.publicLoaded = false;
    state.myLoaded = false;
    loadPublic();
    if (state.user) loadMine();
  }

  function findFile(id) {
    var all = state.myFiles.concat(state.publicFiles);
    for (var i = 0; i < all.length; i++) {
      if (all[i].id === id) return all[i];
    }
    return null;
  }

  function withFile(id, fn) {
    var local = findFile(id);
    if (local) return fn(local);
    return store.getFile(id).then(fn);
  }

  /* ---------- Hộp thoại ---------- */

  function openDialog(html, options) {
    var root = $('#modalRoot');
    if (!root.firstChild) state.lastFocus = document.activeElement;
    root.innerHTML = '<div class="backdrop" data-backdrop><div class="dialog' + (options && options.wide ? ' dialog--wide' : '') +
      '" role="dialog" aria-modal="true" aria-labelledby="dlgTitle">' + html + '</div></div>';
    document.body.classList.add('is-locked');
    var dialog = $('.dialog', root);
    var focusable = $$('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled])', dialog);
    if (focusable.length) focusable[0].focus();
  }

  function closeDialog() {
    var root = $('#modalRoot');
    if (!root.firstChild) return;
    root.innerHTML = '';
    document.body.classList.remove('is-locked');
    state.objectUrls.forEach(function (url) { URL.revokeObjectURL(url); });
    state.objectUrls = [];
    if (/#f=/.test(location.hash || '')) {
      history.replaceState(null, '', location.pathname + location.search);
    }
    if (state.lastFocus && state.lastFocus.focus) state.lastFocus.focus();
    state.lastFocus = null;
  }

  function trapFocus(e) {
    var dialog = $('.dialog');
    if (!dialog) return;
    var nodes = $$('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled])', dialog)
      .filter(function (node) { return node.offsetParent !== null; });
    if (!nodes.length) return;
    var first = nodes[0];
    var last = nodes[nodes.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function toast(message, kind) {
    var box = $('#toasts');
    var el = document.createElement('div');
    el.className = 'toast toast--' + (kind || 'info');
    el.setAttribute('role', kind === 'error' ? 'alert' : 'status');
    el.innerHTML = icon(kind === 'error' ? 'alert' : (kind === 'ok' ? 'check' : 'info')) + '<span></span>';
    el.lastChild.textContent = message;
    box.appendChild(el);
    setTimeout(function () {
      el.classList.add('is-out');
      setTimeout(function () { el.remove(); }, 220);
    }, 4200);
  }

  /* ---------- Đăng nhập / đăng ký ---------- */

  function openAuth(mode, note, returnFileId) {
    var isRegister = mode === 'register';
    state.authNote = note || '';
    state.authReturnFile = returnFileId || null;

    var html = '<div class="dialog__head"><div class="dialog__titlewrap">' +
      '<h2 class="dialog__title" id="dlgTitle">' + (isRegister ? 'Tạo tài khoản' : 'Đăng nhập') + '</h2>' +
      '<p class="dialog__sub">' + (isRegister ? 'Miễn phí. Có tài khoản mới tải lên và tải về được.' : 'Chào mừng bạn quay lại kho file.') + '</p></div>' +
      '<button class="iconbtn" type="button" data-action="close-dialog" aria-label="Đóng">' + icon('x') + '</button></div>' +
      '<div class="dialog__body">' +
        '<div class="tabs" role="tablist">' +
          '<button class="tab' + (isRegister ? '' : ' is-active') + '" type="button" role="tab" data-action="auth-tab" data-mode="login">Đăng nhập</button>' +
          '<button class="tab' + (isRegister ? ' is-active' : '') + '" type="button" role="tab" data-action="auth-tab" data-mode="register">Tạo tài khoản</button>' +
        '</div>' +
        (state.authNote ? '<div class="alert alert--info">' + icon('info', 16) + '<span>' + esc(state.authNote) + '</span></div>' : '') +
        (isRegister && store.hasAdmin() === false
          ? '<div class="alert alert--info">' + icon('info', 16) + '<span>Tài khoản đầu tiên đăng ký sẽ được cấp quyền quản trị.</span></div>'
          : '') +
        '<div id="authError"></div>' +
        '<form id="authForm" novalidate>' +
          (isRegister ? '<label class="field"><span class="field__label">Tên hiển thị</span>' +
            '<input class="field__input" type="text" name="displayName" autocomplete="name" maxlength="60" placeholder="Ví dụ: Minh Nguyễn"></label>' : '') +
          '<label class="field"><span class="field__label">Email</span>' +
            '<input class="field__input" type="email" name="email" autocomplete="email" placeholder="ban@email.com"></label>' +
          '<label class="field"><span class="field__label">Mật khẩu</span>' +
            '<input class="field__input" type="password" name="password" autocomplete="' + (isRegister ? 'new-password' : 'current-password') + '" placeholder="Tối thiểu 6 ký tự"></label>' +
          '<button class="btn btn--primary" type="submit" id="authSubmit" style="width:100%">' + (isRegister ? 'Tạo tài khoản' : 'Đăng nhập') + '</button>' +
        '</form>' +
        (store.getMode() === 'demo' ? '<p class="field__hint" style="margin-top:14px">Đang ở chế độ demo: tài khoản chỉ lưu trên trình duyệt này.</p>' : '') +
      '</div>';

    openDialog(html);
    $('#authForm').addEventListener('submit', function (e) {
      e.preventDefault();
      submitAuth(mode);
    });
  }

  function showAuthError(message) {
    var box = $('#authError');
    if (box) box.innerHTML = '<div class="alert alert--error">' + icon('alert', 16) + '<span>' + esc(message) + '</span></div>';
  }

  function submitAuth(mode) {
    var form = $('#authForm');
    var button = $('#authSubmit');
    var email = form.elements.namedItem('email').value.trim();
    var password = form.elements.namedItem('password').value;
    var nameField = form.elements.namedItem('displayName');
    var name = nameField ? nameField.value.trim() : '';

    if (!email || email.indexOf('@') === -1) { showAuthError('Vui lòng nhập email hợp lệ.'); return; }
    if (password.length < 6) { showAuthError('Mật khẩu tối thiểu 6 ký tự.'); return; }
    if (mode === 'register' && !name) { showAuthError('Vui lòng nhập tên hiển thị.'); return; }

    button.disabled = true;
    button.textContent = 'Đang xử lý…';
    var operation = mode === 'register' ? store.signUp(name, email, password) : store.signIn(email, password);

    operation.then(function (result) {
      if (result && result.needsConfirmation) {
        closeDialog();
        toast('Kiểm tra email để xác nhận tài khoản trước khi đăng nhập.', 'ok');
        return;
      }
      toast(mode === 'register' ? 'Đã tạo tài khoản. Chào mừng bạn!' : 'Đã đăng nhập.', 'ok');
      if (state.detailFile) {
        renderDetail(state.detailFile);
      } else {
        closeDialog();
        if (state.authReturnFile) {
          var id = state.authReturnFile;
          state.authReturnFile = null;
          openFile(id);
        }
      }
    }).catch(function (err) {
      button.disabled = false;
      button.textContent = mode === 'register' ? 'Tạo tài khoản' : 'Đăng nhập';
      showAuthError(err.message || 'Có lỗi xảy ra.');
    });
  }

  function doLogout() {
    store.signOut().then(function () {
      toast('Đã đăng xuất.', 'info');
    }).catch(function (err) {
      toast(err.message || 'Không đăng xuất được.', 'error');
    });
  }

  /* ---------- Chi tiết file ---------- */

  function shareUrl(id) {
    return location.origin + location.pathname + '#f=' + id;
  }

  function metaItem(label, valueHtml) {
    return '<div class="meta__item"><dt>' + label + '</dt><dd>' + valueHtml + '</dd></div>';
  }

  function renderDetail(file) {
    state.detailFile = file;
    var isOwner = !!(state.user && state.user.id === file.ownerId);
    var isAdmin = !!(state.user && state.user.role === 'admin');
    var canDelete = isOwner || (isAdmin && file.isPublic);
    var kind = kindOf(file);
    var locked = !state.user;

    var html = '<div class="dialog__head">' +
      '<span class="ftype ftype--' + kind + '">' + icon(KIND_ICON[kind]) + '</span>' +
      '<div class="dialog__titlewrap">' +
        '<h2 class="dialog__title" id="dlgTitle">' + esc(file.name) + '</h2>' +
        '<p class="dialog__sub">' + fmtSize(file.size) + ' · ' + esc(fmtDate(file.createdAt)) +
          ' · <span id="detailDownloads">' + fmtNumber(file.downloads) + '</span> lượt tải</p>' +
      '</div>' +
      '<button class="iconbtn" type="button" data-action="close-dialog" aria-label="Đóng">' + icon('x') + '</button></div>' +
      '<div class="dialog__body"><div class="detail">' +
        '<div class="preview" id="preview"></div>' +
        '<dl class="meta">' +
          metaItem('Loại', '<span class="mono">' + esc(extLabel(file.name)) + '</span> · ' + esc(file.mime || 'không rõ')) +
          metaItem('Người đăng', esc(file.ownerName)) +
          metaItem('Ngày tải lên', esc(fmtFullDate(file.createdAt))) +
          metaItem('Trạng thái', file.isPublic ? chipPublic() : chipPrivate()) +
          '<div class="meta__item meta__item--stack"><dt>Link chia sẻ</dt><dd>' +
            '<input class="field__input mono" type="text" id="shareInput" readonly value="' + esc(shareUrl(file.id)) + '" aria-label="Link chia sẻ">' +
          '</dd></div>' +
        '</dl>' +
      '</div></div>' +
      '<div class="dialog__foot">' +
        (locked
          ? '<button class="btn btn--primary" type="button" data-action="require-auth" data-id="' + esc(file.id) + '" data-note="Bạn cần tài khoản để tải file này.">' + icon('lock') + 'Đăng nhập để tải</button>'
          : '<button class="btn btn--primary" type="button" data-action="download" data-id="' + esc(file.id) + '">' + icon('download') + 'Tải xuống</button>') +
        '<button class="btn btn--secondary" type="button" data-action="share" data-id="' + esc(file.id) + '">' + icon('copy') + 'Sao chép link</button>' +
        '<span class="spacer"></span>' +
        (isOwner
          ? '<button class="btn btn--ghost" type="button" data-action="toggle-visibility" data-id="' + esc(file.id) + '">' +
              icon(file.isPublic ? 'lock' : 'globe') + (file.isPublic ? 'Đặt riêng tư' : 'Công khai hóa') + '</button>'
          : '') +
        (canDelete
          ? '<button class="btn btn--ghost btn--danger-ghost" type="button" data-action="delete-file" data-id="' + esc(file.id) + '">' + icon('trash') + 'Xóa</button>'
          : '') +
      '</div>';

    openDialog(html, { wide: true });
    loadPreview(file);
  }

  function previewMessage(text, iconName) {
    return '<div class="state"><div class="state__ic">' + icon(iconName || 'file', 22) + '</div>' +
      '<p class="state__text">' + esc(text) + '</p></div>';
  }

  function loadPreview(file) {
    var box = $('#preview');
    if (!box) return;
    var kind = kindOf(file);
    var textLike = kind === 'doc' || kind === 'sheet' || kind === 'code';

    if (kind === 'archive' || kind === 'other' || (textLike && !isTextLike(file))) {
      box.innerHTML = previewMessage('Loại file này không xem trước được. Hãy tải về để mở.', KIND_ICON[kind]);
      return;
    }

    box.innerHTML = previewMessage('Đang tải bản xem trước…');
    store.getPreviewUrl(file).then(function (url) {
      if (!document.body.contains(box)) return;
      if (url.indexOf('blob:') === 0) state.objectUrls.push(url);
      if (kind === 'image') {
        box.innerHTML = '<img src="' + esc(url) + '" alt="' + esc(file.name) + '">';
      } else if (kind === 'video') {
        box.innerHTML = '<video controls preload="metadata" src="' + esc(url) + '"></video>';
      } else if (kind === 'audio') {
        box.innerHTML = '<audio controls src="' + esc(url) + '"></audio>';
      } else if (kind === 'pdf') {
        box.innerHTML = '<iframe src="' + esc(url) + '" title="Xem trước ' + esc(file.name) + '"></iframe>';
      } else {
        return fetch(url).then(function (res) {
          if (!res.ok) throw new Error('Không tải được nội dung file.');
          return res.text();
        }).then(function (text) {
          if (!document.body.contains(box)) return;
          var pre = document.createElement('pre');
          pre.textContent = text.length > 120000 ? text.slice(0, 120000) + '\n\n… (nội dung bị cắt bớt)' : text;
          box.innerHTML = '';
          box.appendChild(pre);
        });
      }
    }).catch(function (err) {
      if (!document.body.contains(box)) return;
      box.innerHTML = previewMessage(err.message || 'Không xem trước được file này.', 'alert');
    });
  }

  function openFile(id) {
    var local = findFile(id);
    if (local) {
      renderDetail(local);
      return;
    }
    openDialog('<div class="dialog__body"><h2 class="sr" id="dlgTitle">Đang mở file</h2>' +
      previewMessage('Đang mở file…') + '</div>');
    store.getFile(id).then(renderDetail).catch(function (err) {
      openDialog('<div class="dialog__head"><div class="dialog__titlewrap">' +
        '<h2 class="dialog__title" id="dlgTitle">Không mở được file</h2>' +
        '<p class="dialog__sub">' + esc(err.message || 'File không tồn tại hoặc đang ở chế độ riêng tư.') + '</p></div>' +
        '<button class="iconbtn" type="button" data-action="close-dialog" aria-label="Đóng">' + icon('x') + '</button></div>' +
        '<div class="dialog__foot"><span class="spacer"></span>' +
        '<button class="btn btn--secondary" type="button" data-action="close-dialog">Đóng</button></div>');
    });
  }

  /* ---------- Hành động với file ---------- */

  function download(file) {
    if (!file) return;
    if (!state.user) {
      openAuth('login', 'Bạn cần tài khoản để tải file này.', file.id);
      return;
    }
    store.getDownloadUrl(file).then(function (url) {
      var link = document.createElement('a');
      link.href = url;
      link.download = file.name;
      link.rel = 'noopener';
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      link.remove();

      store.incrementDownload(file.id);
      file.downloads = (file.downloads || 0) + 1;
      renderList('explore');
      renderList('mine');
      renderLandingRecent();
      var counter = $('#detailDownloads');
      if (counter) counter.textContent = fmtNumber(file.downloads);
      toast('Đang tải ' + file.name, 'ok');
    }).catch(function (err) {
      toast(err.message || 'Không tải được file.', 'error');
    });
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return legacyCopy(text);
  }

  function legacyCopy(text) {
    return new Promise(function (resolve, reject) {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      var ok = document.execCommand('copy');
      area.remove();
      if (ok) resolve(); else reject(new Error('Trình duyệt không cho phép sao chép.'));
    });
  }

  function share(file) {
    if (!file) return;
    if (!state.user) {
      openAuth('login', 'Bạn cần tài khoản để chia sẻ file.', file.id);
      return;
    }
    copyText(shareUrl(file.id)).then(function () {
      toast(file.isPublic
        ? 'Đã sao chép link chia sẻ.'
        : 'Đã sao chép link. File đang riêng tư nên chỉ bạn mở được.', 'ok');
    }).catch(function () {
      var input = $('#shareInput');
      if (input) {
        input.focus();
        input.select();
        toast('Đã chọn link. Bấm Ctrl+C để sao chép.', 'info');
      } else {
        toast('Không sao chép được tự động. Hãy mở chi tiết file để lấy link.', 'error');
      }
    });
  }

  function toggleVisibility(file) {
    if (!file) return;
    store.setVisibility(file, !file.isPublic).then(function (updated) {
      state.myFiles = state.myFiles.map(function (f) { return f.id === updated.id ? updated : f; });
      renderList('mine');
      renderUsage();
      if (state.detailFile && state.detailFile.id === updated.id) renderDetail(updated);
      state.publicLoaded = false;
      loadPublic();
      toast(updated.isPublic ? 'File đã công khai. Mọi thành viên đều tải được.' : 'File đã chuyển sang riêng tư.', 'ok');
    }).catch(function (err) {
      toast(err.message || 'Không đổi được trạng thái file.', 'error');
    });
  }

  function askDelete(file) {
    if (!file) return;
    var isOwner = !!(state.user && state.user.id === file.ownerId);
    var adminNote = isOwner ? '' : ' Bạn đang dùng quyền quản trị để xóa file của ' + file.ownerName + '.';
    openDialog('<div class="dialog__head"><div class="dialog__titlewrap">' +
      '<h2 class="dialog__title" id="dlgTitle">Xóa file này?</h2>' +
      '<p class="dialog__sub">' + esc(file.name) + ' sẽ bị xóa vĩnh viễn và link chia sẻ sẽ không còn hoạt động.' + esc(adminNote) + '</p></div>' +
      '<button class="iconbtn" type="button" data-action="close-dialog" aria-label="Đóng">' + icon('x') + '</button></div>' +
      '<div class="dialog__foot"><span class="spacer"></span>' +
      '<button class="btn btn--secondary" type="button" data-action="close-dialog">Hủy</button>' +
      '<button class="btn btn--danger" type="button" data-action="confirm-delete" data-id="' + esc(file.id) + '">Xóa file</button></div>');
  }

  function doDelete(file) {
    if (!file) return;
    var button = $('[data-action="confirm-delete"]');
    if (button) {
      button.disabled = true;
      button.textContent = 'Đang xóa…';
    }
    store.remove(file).then(function () {
      state.myFiles = state.myFiles.filter(function (f) { return f.id !== file.id; });
      state.publicFiles = state.publicFiles.filter(function (f) { return f.id !== file.id; });
      state.detailFile = null;
      closeDialog();
      renderList('mine');
      renderList('explore');
      renderLandingRecent();
      renderUsage();
      toast('Đã xóa ' + file.name, 'ok');
    }).catch(function (err) {
      closeDialog();
      toast(err.message || 'Không xóa được file.', 'error');
    });
  }

  /* ---------- Tải lên ---------- */

  function pickFiles() {
    if (!state.user) {
      openAuth('register', 'Bạn cần tài khoản để tải file lên.');
      return;
    }
    $('#fileInput').click();
  }

  function handleFiles(list) {
    var files = Array.prototype.slice.call(list || []);
    if (!files.length) return;
    if (!state.user) {
      openAuth('register', 'Bạn cần tài khoản để tải file lên.');
      return;
    }
    state.uploads = state.uploads.filter(function (item) { return item.status === 'uploading'; });
    files.forEach(queueUpload);
  }

  function queueUpload(file) {
    var item = { id: ++uploadSeq, name: file.name, progress: 0, status: 'uploading', error: '' };
    state.uploads.push(item);
    renderQueue();

    if (file.size > LIMITS.maxFile) {
      item.status = 'error';
      item.error = 'Vượt quá ' + fmtSize(LIMITS.maxFile) + ' mỗi file.';
      renderQueue();
      return;
    }

    state.pendingUploads++;
    store.upload(file, {
      isPublic: state.uploadPublic,
      onProgress: function (percent) {
        item.progress = percent;
        renderQueue();
      }
    }).then(function () {
      item.status = 'done';
      item.progress = 100;
      toast('Đã tải lên ' + item.name, 'ok');
    }).catch(function (err) {
      item.status = 'error';
      item.error = err.message || 'Tải lên thất bại.';
    }).then(function () {
      state.pendingUploads--;
      renderQueue();
      if (state.pendingUploads === 0) reloadLists();
    });
  }

  /* ---------- Tài khoản ---------- */

  function openAccount() {
    var u = state.user;
    if (!u) return;
    var used = state.myFiles.reduce(function (sum, f) { return sum + f.size; }, 0);
    openDialog('<div class="dialog__head"><div class="dialog__titlewrap">' +
      '<h2 class="dialog__title" id="dlgTitle">Tài khoản</h2>' +
      '<p class="dialog__sub">' + esc(u.email) + '</p></div>' +
      '<button class="iconbtn" type="button" data-action="close-dialog" aria-label="Đóng">' + icon('x') + '</button></div>' +
      '<div class="dialog__body">' +
        '<dl class="meta">' +
          metaItem('Vai trò', u.role === 'admin' ? 'Quản trị viên' : 'Thành viên') +
          metaItem('Số file', fmtNumber(state.myFiles.length)) +
          metaItem('Dung lượng đã dùng', fmtSize(used) + ' / ' + fmtSize(LIMITS.maxTotal)) +
          metaItem('Ngày tham gia', esc(fmtFullDate(u.createdAt))) +
        '</dl>' +
        '<form id="accountForm" style="margin-top:20px" novalidate>' +
          '<label class="field"><span class="field__label">Tên hiển thị</span>' +
            '<input class="field__input" type="text" name="displayName" maxlength="60" value="' + esc(u.name) + '"></label>' +
          '<div id="accountError"></div>' +
          '<button class="btn btn--secondary" type="submit" id="accountSave">Lưu tên</button>' +
        '</form>' +
      '</div>' +
      '<div class="dialog__foot">' +
        '<button class="btn btn--ghost" type="button" data-action="logout">' + icon('logout') + 'Đăng xuất</button>' +
        '<span class="spacer"></span>' +
        '<button class="btn btn--primary" type="button" data-action="close-dialog">Xong</button>' +
      '</div>');

    $('#accountForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var button = $('#accountSave');
      var errorBox = $('#accountError');
      var name = $('#accountForm').elements.namedItem('displayName').value.trim();
      errorBox.innerHTML = '';
      if (!name) {
        errorBox.innerHTML = '<div class="alert alert--error">' + icon('alert', 16) + '<span>Tên hiển thị không được để trống.</span></div>';
        return;
      }
      button.disabled = true;
      button.textContent = 'Đang lưu…';
      store.updateProfile(name).then(function () {
        closeDialog();
        toast('Đã cập nhật tên hiển thị.', 'ok');
        reloadLists();
      }).catch(function (err) {
        button.disabled = false;
        button.textContent = 'Lưu tên';
        errorBox.innerHTML = '<div class="alert alert--error">' + icon('alert', 16) + '<span>' + esc(err.message || 'Không lưu được.') + '</span></div>';
      });
    });
  }

  function openSetup() {
    var steps = [
      'Tạo một dự án miễn phí trên supabase.com.',
      'Mở SQL Editor, dán toàn bộ nội dung file <code class="mono">supabase/schema.sql</code> rồi bấm Run.',
      'Vào Project Settings > API, sao chép Project URL và anon public key.',
      'Dán hai giá trị đó vào <code class="mono">assets/js/config.js</code>.',
      'Commit lên GitHub và bật GitHub Pages cho kho mã.'
    ];
    openDialog('<div class="dialog__head"><div class="dialog__titlewrap">' +
      '<h2 class="dialog__title" id="dlgTitle">Bật lưu trữ thật</h2>' +
      '<p class="dialog__sub">Để mọi người dùng chung tài khoản và file, cần một nơi lưu trữ ngoài trình duyệt.</p></div>' +
      '<button class="iconbtn" type="button" data-action="close-dialog" aria-label="Đóng">' + icon('x') + '</button></div>' +
      '<div class="dialog__body"><ol class="steps" style="grid-template-columns:1fr;gap:12px">' +
      steps.map(function (text, index) {
        return '<li class="step" style="padding:16px"><span class="step__num">Bước ' + (index + 1) + '</span>' +
          '<p class="step__text" style="margin-top:10px">' + text + '</p></li>';
      }).join('') +
      '</ol>' +
      '<div class="alert alert--info" style="margin:16px 0 0">' + icon('info', 16) +
        '<span>Tài khoản đăng ký đầu tiên sau khi chạy schema sẽ tự động có quyền quản trị: xóa được file công khai của người khác.</span></div>' +
      '</div>' +
      '<div class="dialog__foot"><span class="spacer"></span>' +
      '<button class="btn btn--primary" type="button" data-action="close-dialog">Đã hiểu</button></div>');
  }

  /* ---------- Điều hướng ---------- */

  function syncViews() {
    $$('.view').forEach(function (view) { view.hidden = view.id !== 'view-' + state.view; });
  }

  function showView(name) {
    if (name === 'mine' && !state.user) {
      openAuth('login', 'Đăng nhập để xem kho file của bạn.');
      return;
    }
    state.view = name;
    syncViews();
    renderNav();
    window.scrollTo(0, 0);
    if (name === 'explore' && !state.publicLoaded && !state.publicLoading) loadPublic();
    if (name === 'mine') {
      if (!state.myLoaded && !state.myLoading) loadMine();
      renderUsage();
      renderQueue();
    }
  }

  function onAuthChange(user) {
    var newId = user ? user.id : null;
    var changed = newId !== state.userId;
    state.user = user;
    state.userId = newId;

    if (changed) {
      state.myFiles = [];
      state.myLoaded = false;
      state.myLoading = false;
      state.myError = '';
      state.uploads = [];
      state.pendingUploads = 0;
      renderQueue();
      if (user) loadMine();
    }
    if (!user && state.view === 'mine') {
      state.view = 'explore';
      syncViews();
    }

    renderAuthArea();
    renderNav();
    renderList('explore');
    renderList('mine');
    renderLandingRecent();
    renderUsage();
    if (state.detailFile) renderDetail(state.detailFile);
  }

  /* ---------- Sự kiện ---------- */

  function handleHash() {
    var match = /#f=([\w-]+)/.exec(location.hash || '');
    if (match) openFile(match[1]);
  }

  function bindEvents() {
    document.addEventListener('click', function (e) {
      var target = e.target;
      if (!(target instanceof Element)) return;

      var backdrop = target.closest('[data-backdrop]');
      if (backdrop && target === backdrop) {
        closeDialog();
        return;
      }

      var chip = target.closest('.filterchip');
      if (chip) {
        var scope = chip.closest('.filters').id === 'mineFilters' ? 'mine' : 'explore';
        state.filters[scope].type = chip.getAttribute('data-type');
        renderChips(scope);
        renderList(scope);
        return;
      }

      var el = target.closest('[data-action]');
      if (!el) {
        closeUserMenu();
        closeNav();
        return;
      }

      var action = el.getAttribute('data-action');
      var id = el.getAttribute('data-id');

      if (action === 'toggle-menu') {
        toggleUserMenu(el);
        return;
      }
      closeUserMenu();
      closeNav();

      switch (action) {
        case 'go-landing': showView('landing'); break;
        case 'go-explore': showView('explore'); break;
        case 'go-mine': showView('mine'); break;
        case 'toggle-nav': toggleNav(el); break;
        case 'login': openAuth('login'); break;
        case 'register': openAuth('register'); break;
        case 'auth-tab': openAuth(el.getAttribute('data-mode'), state.authNote, state.authReturnFile); break;
        case 'require-auth': openAuth('login', el.getAttribute('data-note'), id); break;
        case 'close-dialog': closeDialog(); break;
        case 'logout': doLogout(); break;
        case 'account': openAccount(); break;
        case 'open-setup': openSetup(); break;
        case 'upload-cta':
          if (state.user) {
            showView('mine');
            var zone = $('#dropzone');
            if (zone) zone.scrollIntoView({ behavior: 'smooth', block: 'center' });
          } else {
            openAuth('register', 'Bạn cần tài khoản để tải file lên.');
          }
          break;
        case 'pick-files': pickFiles(); break;
        case 'open': openFile(id); break;
        case 'download': withFile(id, download); break;
        case 'share': withFile(id, share); break;
        case 'toggle-visibility': withFile(id, toggleVisibility); break;
        case 'delete-file': withFile(id, askDelete); break;
        case 'confirm-delete': withFile(id, doDelete); break;
        case 'retry':
          if (el.getAttribute('data-scope') === 'mine') loadMine(); else loadPublic();
          break;
        case 'clear-filters': clearFilters(el.getAttribute('data-scope')); break;
      }
    });

    document.addEventListener('input', function (e) {
      var id = e.target.id;
      if (id !== 'exploreSearch' && id !== 'mineSearch') return;
      var scope = id === 'mineSearch' ? 'mine' : 'explore';
      state.filters[scope].q = e.target.value;
      renderList(scope);
    });

    document.addEventListener('change', function (e) {
      var id = e.target.id;
      if (id === 'exploreSort' || id === 'mineSort') {
        var scope = id === 'mineSort' ? 'mine' : 'explore';
        state.filters[scope].sort = e.target.value;
        renderList(scope);
      } else if (id === 'publicSwitch') {
        state.uploadPublic = e.target.checked;
      } else if (id === 'fileInput') {
        handleFiles(e.target.files);
        e.target.value = '';
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if ($('#modalRoot').firstChild) closeDialog();
        else {
          closeUserMenu();
          closeNav();
        }
      } else if (e.key === 'Tab' && $('#modalRoot').firstChild) {
        trapFocus(e);
      }
    });

    var dropzone = $('#dropzone');
    dropzone.addEventListener('click', function (e) {
      if (e.target.closest('label') || e.target.closest('button')) return;
      pickFiles();
    });
    dropzone.addEventListener('dragenter', function () { dropzone.classList.add('is-over'); });
    dropzone.addEventListener('dragleave', function () { dropzone.classList.remove('is-over'); });
    dropzone.addEventListener('drop', function () { dropzone.classList.remove('is-over'); });

    var dragDepth = 0;
    var overlay = $('#dragOverlay');
    var hasFiles = function (e) {
      return e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') !== -1;
    };
    window.addEventListener('dragenter', function (e) {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepth++;
      if (state.user) overlay.hidden = false;
    });
    window.addEventListener('dragover', function (e) {
      if (!hasFiles(e)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    });
    window.addEventListener('dragleave', function (e) {
      if (!hasFiles(e)) return;
      dragDepth = Math.max(0, dragDepth - 1);
      if (!dragDepth) overlay.hidden = true;
    });
    window.addEventListener('drop', function (e) {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepth = 0;
      overlay.hidden = true;
      handleFiles(e.dataTransfer.files);
    });

    window.addEventListener('hashchange', handleHash);
  }

  /* ---------- Khởi động ---------- */

  function boot() {
    $('#exploreFilters').innerHTML = filterStripHtml('explore');
    $('#mineFilters').innerHTML = filterStripHtml('mine');
    renderChips('explore');
    renderChips('mine');
    $('#noteMaxFile').textContent = fmtSize(LIMITS.maxFile);
    $('#noteMaxTotal').textContent = fmtSize(LIMITS.maxTotal);
    $('#dropMaxFile').textContent = fmtSize(LIMITS.maxFile);

    bindEvents();
    renderNav();
    renderAuthArea();
    renderList('explore');
    renderList('mine');
    renderLandingRecent();

    store.onAuthChange(onAuthChange);

    store.init().then(function () {
      state.ready = true;
      var demo = store.getMode() === 'demo';
      $('#demoBanner').hidden = !demo;
      $('#footerMode').textContent = demo
        ? 'Chế độ demo · Chạy trên GitHub Pages'
        : 'Chạy trên GitHub Pages · Dữ liệu lưu trên Supabase';
      renderAuthArea();
      renderNav();
      if (store.getBootError()) toast(store.getBootError(), 'error');
      return loadPublic();
    }).then(handleHash).catch(function (err) {
      console.error(err);
      state.ready = true;
      renderAuthArea();
      toast('Không khởi động được ứng dụng: ' + (err.message || err), 'error');
    });
  }

  boot();
})();
