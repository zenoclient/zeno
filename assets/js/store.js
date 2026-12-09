/* KhoFile — lớp dữ liệu.
   Hai chế độ:
   - 'supabase': tài khoản, metadata và file lưu trên Supabase (dùng chung cho mọi người).
   - 'demo': chưa cấu hình Supabase, mọi thứ lưu trong trình duyệt để xem trước giao diện. */

(function () {
  'use strict';

  var cfg = window.KHOFILE_CONFIG || {};
  var BUCKET = cfg.bucket || 'files';
  var LIMITS = {
    maxFile: cfg.maxFileSize || 50 * 1024 * 1024,
    maxTotal: cfg.maxTotalSize || 200 * 1024 * 1024
  };

  var mode = cfg.supabaseUrl && cfg.supabaseAnonKey ? 'supabase' : 'demo';
  var currentUser = null;
  var listeners = [];
  var sb = null;
  var dbPromise = null;
  var bootError = '';

  var USERS_KEY = 'khofile.users.v1';
  var SESSION_KEY = 'khofile.session.v1';
  var SEED_KEY = 'khofile.seeded.v1';

  /* ---------- Tiện ích ---------- */

  function uid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function readJson(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function writeJson(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function fmtSize(bytes) {
    if (!bytes) return '0 B';
    var units = ['B', 'KB', 'MB', 'GB'];
    var i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    var v = bytes / Math.pow(1024, i);
    return (i === 0 ? v : v.toFixed(v < 10 ? 1 : 0)) + ' ' + units[i];
  }

  function emit() {
    listeners.slice().forEach(function (fn) {
      try { fn(currentUser); } catch (e) { console.error(e); }
    });
  }

  function setUser(user) {
    currentUser = user || null;
    emit();
  }

  var AUTH_ERRORS = [
    ['Invalid login credentials', 'Email hoặc mật khẩu không đúng.'],
    ['User already registered', 'Email này đã được đăng ký.'],
    ['Email not confirmed', 'Bạn cần xác nhận email trước khi đăng nhập.'],
    ['Password should be at least', 'Mật khẩu tối thiểu 6 ký tự.'],
    ['Too many requests', 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.'],
    ['rate limit', 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.'],
    ['Email address', 'Email không hợp lệ.']
  ];

  function friendlyAuthError(message) {
    var msg = String(message || '');
    for (var i = 0; i < AUTH_ERRORS.length; i++) {
      if (msg.indexOf(AUTH_ERRORS[i][0]) !== -1) return AUTH_ERRORS[i][1];
    }
    return msg || 'Có lỗi xảy ra. Vui lòng thử lại.';
  }

  function safeFileName(name) {
    return String(name || 'file')
      .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 120) || 'file';
  }

  /* ---------- Chế độ demo: mật khẩu ---------- */

  function fallbackHash(str) {
    var h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (var i = 0; i < str.length; i++) {
      var ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
  }

  function hashPassword(password, salt) {
    var input = salt + ':' + password;
    if (window.crypto && crypto.subtle) {
      return crypto.subtle.digest('SHA-256', new TextEncoder().encode(input))
        .then(function (buf) {
          return Array.prototype.map.call(new Uint8Array(buf), function (b) {
            return b.toString(16).padStart(2, '0');
          }).join('');
        })
        .catch(function () { return fallbackHash(input); });
    }
    return Promise.resolve(fallbackHash(input));
  }

  /* ---------- Chế độ demo: IndexedDB ---------- */

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      if (!window.indexedDB) {
        reject(new Error('Trình duyệt không cho phép lưu trữ cục bộ.'));
        return;
      }
      var req = indexedDB.open('khofile.v1', 1);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains('files')) {
          db.createObjectStore('files', { keyPath: 'id' }).createIndex('ownerId', 'ownerId', { unique: false });
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error('Không mở được kho lưu trữ cục bộ.')); };
    });
    return dbPromise;
  }

  function idbRequest(txMode, run) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction('files', txMode);
        var req = run(tx.objectStore('files'));
        tx.onerror = function () { reject(tx.error); };
        tx.onabort = function () { reject(tx.error || new Error('Thao tác bị hủy.')); };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(req.error); };
      });
    });
  }

  function idbAll() {
    return idbRequest('readonly', function (s) { return s.getAll(); }).then(function (rows) { return rows || []; });
  }
  function idbGet(id) { return idbRequest('readonly', function (s) { return s.get(id); }); }
  function idbPut(rec) { return idbRequest('readwrite', function (s) { return s.put(rec); }); }
  function idbDelete(id) { return idbRequest('readwrite', function (s) { return s.delete(id); }); }

  function strip(rec) {
    var copy = {};
    Object.keys(rec).forEach(function (key) { if (key !== 'blob') copy[key] = rec[key]; });
    return copy;
  }

  var SAMPLE_REPORT = [
    'BÁO CÁO QUÝ 4/2026',
    '',
    '1. Doanh thu: 4,82 tỷ đồng, tăng 12% so với quý trước.',
    '2. Số khách hàng mới: 318.',
    '3. Tỷ lệ giữ chân khách hàng: 87%.',
    '',
    'Việc cần làm trong quý 1/2027:',
    '- Hoàn thiện quy trình hướng dẫn người dùng mới.',
    '- Mở rộng kênh hỗ trợ trực tuyến.',
    '- Rà soát chi phí vận hành.',
    '',
    '(Đây là file mẫu của KhoFile.)'
  ].join('\n');

  var SAMPLE_GUIDE = [
    '# Hướng dẫn dùng KhoFile',
    '',
    '## 1. Tạo tài khoản',
    'Bấm **Tạo tài khoản**, nhập email và mật khẩu.',
    '',
    '## 2. Tải file lên',
    'Vào mục **File của tôi** rồi kéo thả file vào ô tải lên.',
    '',
    '## 3. Chia sẻ',
    'Bấm biểu tượng liên kết ở file bất kỳ để sao chép link.',
    '',
    '## 4. Đổi quyền xem',
    'Mở chi tiết file và chọn **Đặt riêng tư** nếu không muốn người khác thấy.'
  ].join('\n');

  var SAMPLE_JSON = JSON.stringify({
    du_an: 'KhoFile',
    trang_thai: 'dang_phat_trien',
    thanh_vien: [
      { ten: 'Minh', vai_tro: 'Quản lý' },
      { ten: 'Lan', vai_tro: 'Thiết kế' },
      { ten: 'Hải', vai_tro: 'Kỹ thuật' }
    ]
  }, null, 2);

  var SAMPLE_CSV = [
    'Hang muc,Chi phi (VND),Ghi chu',
    'Thiet ke,12000000,Thiet ke giao dien',
    'Lap trinh,45000000,Website va may chu',
    'Luu tru,0,Goi mien phi',
    'Tong,57000000,'
  ].join('\n');

  var SAMPLE_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">' +
    '<rect width="800" height="500" fill="#FAFAF8"/>' +
    '<rect x="40" y="40" width="720" height="420" rx="24" fill="#E7F3F1"/>' +
    '<circle cx="160" cy="250" r="70" fill="#11685F"/>' +
    '<rect x="280" y="196" width="380" height="28" rx="14" fill="#202A32"/>' +
    '<rect x="280" y="248" width="260" height="20" rx="10" fill="#546371"/>' +
    '<text x="280" y="330" font-family="system-ui, sans-serif" font-size="20" fill="#546371">Poster mẫu của KhoFile</text>' +
    '</svg>';

  function samplePng() {
    return new Promise(function (resolve) {
      var canvas = document.createElement('canvas');
      canvas.width = 960;
      canvas.height = 600;
      var g = canvas.getContext('2d');
      var grad = g.createLinearGradient(0, 0, 960, 600);
      grad.addColorStop(0, '#11685F');
      grad.addColorStop(1, '#3FA796');
      g.fillStyle = grad;
      g.fillRect(0, 0, 960, 600);
      g.fillStyle = 'rgba(255,255,255,.12)';
      for (var i = 0; i < 5; i++) {
        g.beginPath();
        g.arc(140 + i * 170, 300 + (i % 2 ? 60 : -40), 120, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#fff';
      g.font = '600 72px system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText('KhoFile', 480, 325);
      canvas.toBlob(function (blob) {
        resolve(blob || new Blob(['KhoFile'], { type: 'text/plain' }));
      }, 'image/png');
    });
  }

  function seedDemo() {
    if (localStorage.getItem(SEED_KEY)) return Promise.resolve();
    return idbAll().then(function (all) {
      if (all.length) {
        localStorage.setItem(SEED_KEY, '1');
        return;
      }
      var day = 86400000;
      var now = Date.now();
      var samples = [
        { name: 'Bao-cao-quy-4-2026.txt', mime: 'text/plain', text: SAMPLE_REPORT, age: 0.2, downloads: 42 },
        { name: 'Huong-dan-su-dung.md', mime: 'text/markdown', text: SAMPLE_GUIDE, age: 1.1, downloads: 17 },
        { name: 'Du-lieu-mau.json', mime: 'application/json', text: SAMPLE_JSON, age: 2.4, downloads: 9 },
        { name: 'Bang-chi-phi.csv', mime: 'text/csv', text: SAMPLE_CSV, age: 3.6, downloads: 31 },
        { name: 'Poster-su-kien.svg', mime: 'image/svg+xml', text: SAMPLE_SVG, age: 5.2, downloads: 12 },
        { name: 'Anh-minh-hoa.png', mime: 'image/png', make: samplePng, age: 6.8, downloads: 58 }
      ];
      return Promise.all(samples.map(function (item, index) {
        var blobReady = item.make ? item.make() : new Blob([item.text], { type: item.mime });
        return Promise.resolve(blobReady).then(function (blob) {
          return idbPut({
            id: 'seed-' + (index + 1),
            ownerId: 'team',
            ownerName: 'KhoFile Team',
            name: item.name,
            size: blob.size,
            mime: item.mime,
            isPublic: true,
            downloads: item.downloads,
            createdAt: now - item.age * day,
            blob: blob
          });
        });
      })).then(function () {
        localStorage.setItem(SEED_KEY, '1');
      });
    });
  }

  function publicUser(u) {
    return { id: u.id, name: u.name, email: u.email, createdAt: u.createdAt, role: u.isAdmin ? 'admin' : 'member' };
  }

  function demoSignUp(name, email, password) {
    email = String(email).trim().toLowerCase();
    var users = readJson(USERS_KEY, []);
    if (users.some(function (u) { return u.email === email; })) {
      return Promise.reject(new Error('Email này đã được đăng ký.'));
    }
    var salt = uid();
    return hashPassword(password, salt).then(function (hash) {
      var user = {
        id: uid(),
        name: String(name).trim(),
        email: email,
        salt: salt,
        hash: hash,
        createdAt: Date.now(),
        isAdmin: users.length === 0
      };
      users.push(user);
      writeJson(USERS_KEY, users);
      writeJson(SESSION_KEY, { userId: user.id });
      setUser(publicUser(user));
      return { needsConfirmation: false };
    });
  }

  function demoSignIn(email, password) {
    email = String(email).trim().toLowerCase();
    var user = readJson(USERS_KEY, []).filter(function (u) { return u.email === email; })[0];
    if (!user) return Promise.reject(new Error('Email hoặc mật khẩu không đúng.'));
    return hashPassword(password, user.salt).then(function (hash) {
      if (hash !== user.hash) throw new Error('Email hoặc mật khẩu không đúng.');
      writeJson(SESSION_KEY, { userId: user.id });
      setUser(publicUser(user));
      return { needsConfirmation: false };
    });
  }

  function initDemo() {
    return seedDemo().catch(function (err) { console.warn(err); }).then(function () {
      var session = readJson(SESSION_KEY, null);
      var user = session ? readJson(USERS_KEY, []).filter(function (u) { return u.id === session.userId; })[0] : null;
      setUser(user ? publicUser(user) : null);
    });
  }

  /* ---------- Chế độ Supabase ---------- */

  function loadLib() {
    if (window.supabase && window.supabase.createClient) return Promise.resolve(window.supabase);
    var urls = [
      'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js',
      'https://unpkg.com/@supabase/supabase-js@2/dist/umd/supabase.js'
    ];
    return new Promise(function (resolve, reject) {
      var index = 0;
      (function next() {
        if (index >= urls.length) {
          reject(new Error('Không tải được thư viện Supabase.'));
          return;
        }
        var script = document.createElement('script');
        script.src = urls[index++];
        script.onload = function () {
          if (window.supabase && window.supabase.createClient) resolve(window.supabase);
          else next();
        };
        script.onerror = next;
        document.head.appendChild(script);
      })();
    });
  }

  function userFromSession(session) {
    var u = session && session.user;
    if (!u) return null;
    var meta = u.user_metadata || {};
    return {
      id: u.id,
      name: meta.full_name || meta.name || String(u.email || '').split('@')[0] || 'Thành viên',
      email: u.email || '',
      createdAt: u.created_at ? new Date(u.created_at).getTime() : Date.now(),
      role: 'member'
    };
  }

  function fetchRole(userId) {
    return sb.from('profiles').select('is_admin').eq('id', userId).maybeSingle()
      .then(function (res) { return res.data && res.data.is_admin ? 'admin' : 'member'; })
      .catch(function () { return 'member'; });
  }

  function applySession(session) {
    var user = userFromSession(session);
    if (!user) {
      setUser(null);
      return Promise.resolve();
    }
    return fetchRole(user.id).then(function (role) {
      user.role = role;
      setUser(user);
    });
  }

  function mapRow(row) {
    return {
      id: row.id,
      ownerId: row.owner_id,
      ownerName: row.owner_name || 'Thành viên',
      name: row.name,
      size: Number(row.size) || 0,
      mime: row.mime || 'application/octet-stream',
      isPublic: !!row.is_public,
      downloads: Number(row.downloads) || 0,
      createdAt: new Date(row.created_at).getTime(),
      storagePath: row.storage_path
    };
  }

  function storageError(xhr) {
    var message = '';
    try {
      var data = JSON.parse(xhr.responseText);
      message = data.message || data.error || '';
    } catch (e) {
      message = xhr.responseText || '';
    }
    if (xhr.status === 413) return 'File vượt quá giới hạn của kho lưu trữ.';
    if (xhr.status === 401 || xhr.status === 403) return 'Không có quyền tải lên. Kiểm tra lại cấu hình Supabase.';
    return 'Tải lên thất bại' + (message ? ': ' + message : ' (mã ' + xhr.status + ').');
  }

  function uploadViaClient(path, file, onProgress) {
    return sb.storage.from(BUCKET).upload(path, file, {
      contentType: file.type || 'application/octet-stream',
      upsert: false
    }).then(function (res) {
      if (res.error) throw new Error('Tải lên thất bại: ' + res.error.message);
      onProgress(99);
    });
  }

  function uploadToStorage(path, file, token, onProgress) {
    var base = String(cfg.supabaseUrl).replace(/\/+$/, '');
    var url = base + '/storage/v1/object/' + BUCKET + '/' + path.split('/').map(encodeURIComponent).join('/');
    return new Promise(function (resolve, reject) {
      var xhr = new XMLHttpRequest();
      xhr.open('POST', url, true);
      xhr.setRequestHeader('apikey', cfg.supabaseAnonKey);
      xhr.setRequestHeader('Authorization', 'Bearer ' + token);
      xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
      xhr.setRequestHeader('x-upsert', 'false');
      xhr.upload.onprogress = function (e) {
        if (e.lengthComputable) onProgress(Math.min(99, Math.round(e.loaded / e.total * 100)));
      };
      xhr.onerror = function () { reject(new Error('Không kết nối được tới máy chủ lưu trữ.')); };
      xhr.onload = function () {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve();
          return;
        }
        if (xhr.status === 404 || xhr.status === 405) {
          uploadViaClient(path, file, onProgress).then(resolve, reject);
          return;
        }
        reject(new Error(storageError(xhr)));
      };
      xhr.send(file);
    });
  }

  /* ---------- API công khai ---------- */

  function init() {
    if (mode !== 'supabase') return initDemo();
    return loadLib().then(function (lib) {
      sb = lib.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
      return sb.auth.getSession();
    }).then(function (res) {
      return applySession(res.data && res.data.session).then(function () {
        sb.auth.onAuthStateChange(function (_event, session) { applySession(session); });
      });
    }).catch(function (err) {
      console.error(err);
      bootError = 'Không kết nối được Supabase nên đang chạy chế độ demo.';
      mode = 'demo';
      return initDemo();
    });
  }

  function signUp(name, email, password) {
    if (mode === 'demo') return demoSignUp(name, email, password);
    return sb.auth.signUp({
      email: email,
      password: password,
      options: { data: { full_name: String(name).trim() } }
    }).then(function (res) {
      if (res.error) throw new Error(friendlyAuthError(res.error.message));
      return { needsConfirmation: !res.data.session };
    });
  }

  function signIn(email, password) {
    if (mode === 'demo') return demoSignIn(email, password);
    return sb.auth.signInWithPassword({ email: email, password: password }).then(function (res) {
      if (res.error) throw new Error(friendlyAuthError(res.error.message));
      return { needsConfirmation: false };
    });
  }

  function signOut() {
    if (mode === 'demo') {
      localStorage.removeItem(SESSION_KEY);
      setUser(null);
      return Promise.resolve();
    }
    return sb.auth.signOut().then(function () { setUser(null); });
  }

  function updateProfile(name) {
    name = String(name || '').trim();
    if (!name) return Promise.reject(new Error('Tên hiển thị không được để trống.'));
    if (mode === 'demo') {
      var users = readJson(USERS_KEY, []);
      var me = users.filter(function (u) { return u.id === currentUser.id; })[0];
      if (!me) return Promise.reject(new Error('Không tìm thấy tài khoản.'));
      me.name = name;
      writeJson(USERS_KEY, users);
      return idbAll().then(function (all) {
        return Promise.all(all.filter(function (f) { return f.ownerId === me.id; }).map(function (f) {
          f.ownerName = name;
          return idbPut(f);
        }));
      }).then(function () {
        setUser(publicUser(me));
        return currentUser;
      });
    }
    return sb.auth.updateUser({ data: { full_name: name } }).then(function (res) {
      if (res.error) throw new Error(friendlyAuthError(res.error.message));
      return sb.from('files').update({ owner_name: name }).eq('owner_id', currentUser.id)
        .then(function () { return res.data.user; });
    }).then(function (user) {
      var updated = userFromSession({ user: user });
      updated.role = currentUser ? currentUser.role : 'member';
      setUser(updated);
      return currentUser;
    });
  }

  function listPublic() {
    if (mode === 'demo') {
      return idbAll().then(function (all) {
        return all.filter(function (f) { return f.isPublic; })
          .sort(function (a, b) { return b.createdAt - a.createdAt; })
          .map(strip);
      });
    }
    return sb.from('files').select('*').eq('is_public', true)
      .order('created_at', { ascending: false }).limit(300)
      .then(function (res) {
        if (res.error) throw new Error(res.error.message);
        return (res.data || []).map(mapRow);
      });
  }

  function listMine() {
    if (!currentUser) return Promise.reject(new Error('Bạn cần đăng nhập.'));
    if (mode === 'demo') {
      return idbAll().then(function (all) {
        return all.filter(function (f) { return f.ownerId === currentUser.id; })
          .sort(function (a, b) { return b.createdAt - a.createdAt; })
          .map(strip);
      });
    }
    return sb.from('files').select('*').eq('owner_id', currentUser.id)
      .order('created_at', { ascending: false }).limit(300)
      .then(function (res) {
        if (res.error) throw new Error(res.error.message);
        return (res.data || []).map(mapRow);
      });
  }

  function getFile(id) {
    if (mode === 'demo') {
      return idbGet(id).then(function (rec) {
        if (!rec) throw new Error('Không tìm thấy file này.');
        if (!rec.isPublic && (!currentUser || rec.ownerId !== currentUser.id)) {
          throw new Error('File này đang ở chế độ riêng tư.');
        }
        return strip(rec);
      });
    }
    return sb.from('files').select('*').eq('id', id).maybeSingle().then(function (res) {
      if (res.error) throw new Error(res.error.message);
      if (!res.data) throw new Error('Không tìm thấy file này hoặc file đang ở chế độ riêng tư.');
      return mapRow(res.data);
    });
  }

  function checkQuota(size) {
    if (!currentUser) return Promise.reject(new Error('Bạn cần đăng nhập để tải file lên.'));
    if (size > LIMITS.maxFile) {
      return Promise.reject(new Error('File vượt quá giới hạn ' + fmtSize(LIMITS.maxFile) + ' mỗi file.'));
    }
    return listMine().then(function (mine) {
      var used = mine.reduce(function (sum, f) { return sum + f.size; }, 0);
      if (used + size > LIMITS.maxTotal) {
        throw new Error('Tài khoản đã dùng ' + fmtSize(used) + ' trong ' + fmtSize(LIMITS.maxTotal) + '. Không đủ chỗ cho file này.');
      }
    });
  }

  function upload(file, options) {
    options = options || {};
    var onProgress = options.onProgress || function () {};
    var isPublic = options.isPublic !== false;

    return checkQuota(file.size).then(function () {
      if (mode === 'demo') {
        onProgress(35);
        var rec = {
          id: uid(),
          ownerId: currentUser.id,
          ownerName: currentUser.name,
          name: file.name,
          size: file.size,
          mime: file.type || 'application/octet-stream',
          isPublic: isPublic,
          downloads: 0,
          createdAt: Date.now(),
          blob: file
        };
        return idbPut(rec).then(function () {
          onProgress(100);
          return strip(rec);
        });
      }

      return sb.auth.getSession().then(function (res) {
        var session = res.data && res.data.session;
        if (!session) throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
        var path = session.user.id + '/' + uid() + '-' + safeFileName(file.name);
        return uploadToStorage(path, file, session.access_token, onProgress).then(function () {
          return sb.from('files').insert({
            owner_id: session.user.id,
            owner_name: currentUser.name,
            name: file.name,
            size: file.size,
            mime: file.type || 'application/octet-stream',
            storage_path: path,
            is_public: isPublic
          }).select('*').single();
        }).then(function (ins) {
          if (ins.error) {
            return sb.storage.from(BUCKET).remove([path]).then(function () {
              throw new Error('Không lưu được thông tin file: ' + ins.error.message);
            });
          }
          onProgress(100);
          return mapRow(ins.data);
        });
      });
    });
  }

  function remove(file) {
    if (mode === 'demo') {
      return idbGet(file.id).then(function (rec) {
        if (!rec) throw new Error('Không tìm thấy file này.');
        var isOwner = !!currentUser && rec.ownerId === currentUser.id;
        var isAdmin = !!currentUser && currentUser.role === 'admin';
        if (!isOwner && !(isAdmin && rec.isPublic)) {
          throw new Error('Bạn không có quyền xóa file này.');
        }
        return idbDelete(file.id);
      });
    }
    return sb.storage.from(BUCKET).remove([file.storagePath]).then(function () {
      return sb.from('files').delete().eq('id', file.id);
    }).then(function (res) {
      if (res.error) throw new Error(res.error.message);
    });
  }

  function setVisibility(file, isPublic) {
    if (mode === 'demo') {
      return idbGet(file.id).then(function (rec) {
        if (!rec) throw new Error('Không tìm thấy file này.');
        rec.isPublic = isPublic;
        return idbPut(rec);
      }).then(function () {
        return Object.assign({}, file, { isPublic: isPublic });
      });
    }
    return sb.from('files').update({ is_public: isPublic }).eq('id', file.id).select('*').single()
      .then(function (res) {
        if (res.error) throw new Error(res.error.message);
        return mapRow(res.data);
      });
  }

  function getDownloadUrl(file) {
    if (mode === 'demo') {
      return idbGet(file.id).then(function (rec) {
        if (!rec || !rec.blob) throw new Error('Không tìm thấy nội dung file.');
        return URL.createObjectURL(rec.blob);
      });
    }
    return sb.storage.from(BUCKET).createSignedUrl(file.storagePath, 120, { download: file.name })
      .then(function (res) {
        if (res.error) throw new Error('Không tạo được link tải: ' + res.error.message);
        return res.data.signedUrl;
      });
  }

  function getPreviewUrl(file) {
    if (mode === 'demo') {
      return idbGet(file.id).then(function (rec) {
        if (!rec || !rec.blob) throw new Error('Không tìm thấy nội dung file.');
        return URL.createObjectURL(rec.blob);
      });
    }
    return sb.storage.from(BUCKET).createSignedUrl(file.storagePath, 300).then(function (res) {
      if (res.error) throw new Error('Không tạo được link xem trước: ' + res.error.message);
      return res.data.signedUrl;
    });
  }

  function incrementDownload(id) {
    var done = function () {};
    if (mode === 'demo') {
      return idbGet(id).then(function (rec) {
        if (!rec) return;
        rec.downloads = (rec.downloads || 0) + 1;
        return idbPut(rec);
      }).catch(done);
    }
    return sb.rpc('increment_download', { file_id: id }).then(done, done);
  }

  window.KhoStore = {
    LIMITS: LIMITS,
    getMode: function () { return mode; },
    getBootError: function () { return bootError; },
    init: init,
    onAuthChange: function (fn) { listeners.push(fn); },
    getUser: function () { return currentUser; },
    hasAdmin: function () {
      if (mode !== 'demo') return null;
      return readJson(USERS_KEY, []).some(function (u) { return u.isAdmin; });
    },
    signUp: signUp,
    signIn: signIn,
    signOut: signOut,
    updateProfile: updateProfile,
    listPublic: listPublic,
    listMine: listMine,
    getFile: getFile,
    upload: upload,
    remove: remove,
    setVisibility: setVisibility,
    getDownloadUrl: getDownloadUrl,
    getPreviewUrl: getPreviewUrl,
    incrementDownload: incrementDownload
  };
})();
