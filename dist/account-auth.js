/* account-auth.js - NDIS username/email sign-in, sign-up and Settings > Accounts.
   Needs supabase/migrations/0001_schema.sql. No server key: everything is database functions
   called with the signed-in person's own session .
   Uses the Supabase client created by vendor/skills/_bootstrap.js (window.APP_SKILLS.supabaseAuth).
   If that client is unavailable (offline / not configured) sign-in and sign-up say so; there are no local logins. */
(function () {
  'use strict';
  var STAND_IN = '@users.noemail.invalid';
  var ROLES = ['admin', 'manager', 'finance', 'compliance', 'staff', 'customer'];

  /* Words shown to people: English, Vietnamese, Korean. Any other language falls back to English
     (same as the rest of the app). tr(key, {x: value}) reads the current page language each time. */
  var TR = {
    "m.invalid": ["Invalid username/email or password.", "Tên đăng nhập/email hoặc mật khẩu không đúng.", "사용자 이름/이메일 또는 비밀번호가 올바르지 않습니다."],
    "m.pending": ["Your account is waiting for an administrator to approve it.", "Tài khoản của bạn đang chờ quản trị viên phê duyệt.", "계정이 관리자 승인을 기다리고 있습니다."],
    "m.inactive": ["This account has been deactivated. Ask an administrator.", "Tài khoản này đã bị vô hiệu hóa. Vui lòng liên hệ quản trị viên.", "이 계정은 비활성화되었습니다. 관리자에게 문의하세요."],
    "m.no_access": ["This account has no access to the staff workspace.", "Tài khoản này không có quyền truy cập không gian làm việc của nhân viên.", "이 계정은 직원 작업 공간에 접근할 수 없습니다."],
    "m.created": ["Account created. An administrator must approve your access before you can sign in.", "Đã tạo tài khoản. Quản trị viên cần phê duyệt quyền truy cập trước khi bạn đăng nhập.", "계정이 생성되었습니다. 로그인하려면 관리자가 접근을 승인해야 합니다."],
    "m.customer_ready": ["Welcome! Your account is ready.", "Chào mừng! Tài khoản của bạn đã sẵn sàng.", "환영합니다! 계정이 준비되었습니다."],
    "m.invalid_username": ["Username must be 2-32 characters: letters, numbers, . _ -", "Tên đăng nhập gồm 2-32 ký tự: chữ cái, số, . _ -", "사용자 이름은 2~32자: 영문, 숫자, . _ - 만 사용할 수 있습니다."],
    "m.invalid_email": ["Enter a valid email address.", "Nhập địa chỉ email hợp lệ.", "올바른 이메일 주소를 입력하세요."],
    "m.weak_password": ["Password must be at least 8 characters.", "Mật khẩu phải có ít nhất 8 ký tự.", "비밀번호는 8자 이상이어야 합니다."],
    "m.username_taken": ["That username is already taken.", "Tên đăng nhập này đã được sử dụng.", "이미 사용 중인 사용자 이름입니다."],
    "m.email_registered": ["That email is already registered. Sign in instead.", "Email này đã được đăng ký. Hãy đăng nhập.", "이미 등록된 이메일입니다. 로그인하세요."],
    "m.too_many_attempts": ["Too many attempts. Wait a few minutes and try again.", "Quá nhiều lần thử. Hãy đợi vài phút rồi thử lại.", "시도 횟수가 너무 많습니다. 몇 분 후 다시 시도하세요."],
    "m.create_failed": ["Could not create the account. Try again.", "Không thể tạo tài khoản. Hãy thử lại.", "계정을 만들 수 없습니다. 다시 시도하세요."],
    "m.offline": ["Sign-in service is not available right now.", "Dịch vụ đăng nhập hiện không khả dụng.", "지금은 로그인 서비스를 사용할 수 없습니다."],
    "c.who": ["Who is signing up?", "Bạn đăng ký với tư cách nào?", "가입하는 분은 누구인가요?"],
    "c.cust_t": ["I’m a customer", "Tôi là khách hàng", "저는 고객입니다"],
    "c.cust_s": ["Book and manage your NDIS services", "Đặt và quản lý dịch vụ NDIS của bạn", "NDIS 서비스를 예약하고 관리하세요"],
    "c.staff_t": ["I’m a team member", "Tôi là thành viên nhóm", "저는 팀원입니다"],
    "c.staff_s": ["Needs administrator approval", "Cần quản trị viên phê duyệt", "관리자 승인이 필요합니다"],
    "c.hint_staff": ["For team members. An administrator must approve your access.", "Dành cho thành viên nhóm. Quản trị viên phải phê duyệt quyền truy cập.", "팀원용입니다. 관리자가 접근을 승인해야 합니다."],
    "c.hint_cust": ["Create your customer account, or continue with Google.", "Tạo tài khoản khách hàng hoặc tiếp tục với Google.", "고객 계정을 만들거나 Google로 계속하세요."],
    "c.back": ["← Back", "← Quay lại", "← 뒤로"],
    "c.btn_staff": ["Request staff access", "Yêu cầu quyền nhân viên", "직원 접근 요청"],
    "c.btn_cust": ["Create account", "Tạo tài khoản", "계정 만들기"],
    "a.title": ["Accounts", "Tài khoản", "계정"],
    "a.intro": ["People sign up with a username or email and wait here for approval. Approve with a role, or reject.", "Mọi người đăng ký bằng tên đăng nhập hoặc email và chờ phê duyệt tại đây. Phê duyệt kèm vai trò hoặc từ chối.", "사용자는 사용자 이름 또는 이메일로 가입한 뒤 여기서 승인을 기다립니다. 역할을 지정해 승인하거나 거절하세요."],
    "a.pending": ["Pending requests", "Yêu cầu đang chờ", "대기 중인 요청"],
    "a.none_pending": ["No pending requests.", "Không có yêu cầu nào đang chờ.", "대기 중인 요청이 없습니다."],
    "a.members": ["Members", "Thành viên", "구성원"],
    "a.customers": ["Customers", "Khách hàng", "고객"],
    "a.none_cust": ["No customers yet. Customers sign up on the public site and are approved automatically.", "Chưa có khách hàng. Khách hàng đăng ký trên trang công khai và được duyệt tự động.", "아직 고객이 없습니다. 고객은 공개 사이트에서 가입하면 자동으로 승인됩니다."],
    "a.approve": ["Approve", "Phê duyệt", "승인"],
    "a.reject": ["Reject", "Từ chối", "거절"],
    "a.delete": ["Delete login", "Xóa tài khoản đăng nhập", "로그인 삭제"],
    "a.save_role": ["Save role", "Lưu vai trò", "역할 저장"],
    "a.give": ["Give access", "Cấp quyền truy cập", "접근 권한 부여"],
    "a.rename": ["Rename", "Đổi tên", "이름 변경"],
    "a.deactivate": ["Deactivate", "Vô hiệu hóa", "비활성화"],
    "a.activate": ["Activate", "Kích hoạt", "활성화"],
    "a.remove": ["Remove access", "Gỡ quyền truy cập", "접근 권한 제거"],
    "a.deactivated": [" - deactivated", " - đã vô hiệu hóa", " - 비활성화됨"],
    "a.noaccess": [" - no access", " - không có quyền", " - 접근 권한 없음"],
    "a.role": ["Role", "Vai trò", "역할"],
    "a.display_name": ["Display name", "Tên hiển thị", "표시 이름"],
    "a.confirm_remove": ["Remove workspace access for {x}? Their login stays.", "Gỡ quyền truy cập không gian làm việc của {x}? Tài khoản đăng nhập vẫn được giữ.", "{x}의 작업 공간 접근 권한을 제거할까요? 로그인 계정은 유지됩니다."],
    "a.confirm_delete": ["Delete the login for {x} permanently?", "Xóa vĩnh viễn tài khoản đăng nhập của {x}?", "{x}의 로그인을 영구 삭제할까요?"],
    "a.in_use": ["This login is still referenced by saved data, so it cannot be deleted. Deactivate it instead.", "Tài khoản này vẫn được dữ liệu đã lưu tham chiếu nên không thể xóa. Hãy vô hiệu hóa thay thế.", "이 로그인은 저장된 데이터에서 아직 참조되고 있어 삭제할 수 없습니다. 대신 비활성화하세요."],
    "a.failed": ["Failed", "Thất bại", "실패"],
    "a.loading": ["Loading...", "Đang tải...", "불러오는 중..."],
    "a.no_session": ["Sign in with a database account to manage accounts.", "Đăng nhập bằng tài khoản cơ sở dữ liệu để quản lý tài khoản.", "계정을 관리하려면 데이터베이스 계정으로 로그인하세요."],
    "a.load_err": ["Could not load accounts: ", "Không thể tải danh sách tài khoản: ", "계정을 불러올 수 없습니다: "],
    "r.admin": ["admin", "Quản trị viên", "관리자"],
    "r.manager": ["manager", "Quản lý", "매니저"],
    "r.finance": ["finance", "Tài chính", "재무"],
    "r.compliance": ["compliance", "Tuân thủ", "컴플라이언스"],
    "r.staff": ["staff", "Nhân viên", "직원"],
    "r.customer": ["customer", "Khách hàng", "고객"]
  };
  function curLang() { var l = String(document.documentElement.lang || 'en').toLowerCase(); return l.indexOf('vi') === 0 ? 1 : l.indexOf('ko') === 0 ? 2 : 0; }
  function tr(k, v) { var e = TR[k]; var s = e ? (e[curLang()] || e[0]) : k; if (v) Object.keys(v).forEach(function (n) { s = s.split('{' + n + '}').join(v[n]); }); return s; }
  var MSG = {};
  ['invalid','pending','inactive','no_access','created','customer_ready','invalid_username','invalid_email','weak_password','username_taken','email_registered','too_many_attempts','create_failed','offline'].forEach(function (k) { Object.defineProperty(MSG, k, { get: function () { return tr('m.' + k); } }); });
  function fail(code, detail) { var e = new Error(detail || code); e.code = code; return e; }
  function say(m) { try { if (typeof toast === 'function') toast(m); else if (window.notify) window.notify(m, { kind: 'warn' }); else alert(m); } catch (_) { alert(m); } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function client() { return (window.APP_SKILLS && window.APP_SKILLS.supabaseAuth) || null; }
  function whenClient(ms) {
    return new Promise(function (res) {
      var t0 = Date.now();
      (function poll() {
        var c = client();
        if (c) return res(c);
        if (Date.now() - t0 > ms) return res(null);
        setTimeout(poll, 150);
      })();
    });
  }

  /* ---- shared: what the app stores once someone is signed in (same keys as the Google path) ---- */
  function startSession(data) {
    if (data.role === 'customer') return startCustomer(data);
    var id = data.username || data.email || 'user';
    var role = data.role || 'staff';
    var name = data.displayName || id;
    try {
      sessionStorage.setItem('vpf_session', JSON.stringify({ id: id, role: role, name: name }));
      sessionStorage.setItem('vcs_session', id);
      sessionStorage.setItem('vs_build_user', id);
      sessionStorage.setItem('vs_build_role', role);
      sessionStorage.setItem('vs_user', id);
      sessionStorage.setItem('vs_role', role);
      sessionStorage.setItem('ndis:oauth_email', data.email || id);
      sessionStorage.setItem('ndis:oauth_name', name);
    } catch (_) { /* storage blocked */ }
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    location.reload();
  }

  /* Customers: no workspace. Same hand-off as the old local customer login (continues a pending booking to checkout). */
  function startCustomer(data) {
    var id = data.username || data.email || 'customer';
    try {
      sessionStorage.setItem('vs_user', id);
      sessionStorage.setItem('vs_role', 'customer');
      sessionStorage.setItem('ndis:oauth_email', data.email || id);
      sessionStorage.setItem('ndis:oauth_name', data.displayName || id);
    } catch (_) { /* storage blocked */ }
    try { if (typeof AUTH !== 'undefined') { AUTH.user = id; AUTH.role = 'customer'; } } catch (_) {}
    try { if (window.AppStore) AppStore.setActor(id, id); } catch (_) {}
    if (location.hash && /access_token|error=|type=/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
    if (typeof completePublicAuth === 'function') completePublicAuth(); else location.reload();
  }

  /* Signed-in login -> workspace access. Logins without access leave a request for an admin and are signed out. */
  async function checkAccess(c) {
    var r = await c.rpc('get_my_access');
    if (r.error) throw r.error;
    var d = r.data;
    async function out(code, file) {
      if (file) { try { await c.rpc('request_access'); } catch (_) {} }
      await c.auth.signOut();
      throw fail(code);
    }
    if (!d) await out('pending', true);
    if (d.isActive === false) await out('inactive', false);
    if (!d.role) await out('pending', true);
    if (d.role === 'customer') return d;
    if (!d.isMember) await out('no_access', false);
    return d;
  }

  async function signIn(login, pw) {
    var c = await whenClient(6000);
    if (!c) throw fail('offline');
    var email = String(login || '').trim();
    if (!email) throw fail('invalid');
    if (email.indexOf('@') < 0) {
      var l = await c.rpc('login_email', { p_login: email });
      email = (l && l.data) || '';
      if (!email) throw fail('invalid');
    }
    var r = await c.auth.signInWithPassword({ email: email, password: pw });
    if (r.error) throw fail('invalid');
    return checkAccess(c);
  }

  /* Browser sign-up, no server key: usernames get a hidden stand-in address. Needs Auth "Confirm email" OFF. */
  async function signUp(name, loginName, password, kind) {
    var c = await whenClient(6000);
    if (!c) throw fail('offline');
    var un = String(loginName || '').trim();
    var full = String(name || '').trim();
    if (String(password || '').length < 8) throw fail('weak_password');
    var email, meta;
    if (un.indexOf('@') >= 0) {
      email = un.toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.slice(-STAND_IN.length) === STAND_IN) throw fail('invalid_email');
      meta = { full_name: full };
    } else {
      if (!/^[A-Za-z0-9._-]{2,32}$/.test(un)) throw fail('invalid_username');
      var free = await c.rpc('username_available', { p_username: un });
      if (free.data === false) throw fail('username_taken');
      email = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2)) + STAND_IN;
      meta = { full_name: full, username_requested: un };
    }
    var r = await c.auth.signUp({ email: email, password: password, options: { data: meta } });
    if (r.error) {
      var m = r.error.message || '';
      if (/registered|exists/i.test(m)) throw fail('email_registered');
      throw fail(r.error.status === 429 || /rate|seconds/i.test(m) ? 'too_many_attempts' : 'create_failed', m);
    }
    if (r.data && r.data.user && Array.isArray(r.data.user.identities) && !r.data.user.identities.length) throw fail('email_registered');
    if (!r.data || !r.data.session) throw fail('create_failed', 'Sign-up needs email confirmation.');
    if (kind === 'staff') {
      try { await c.rpc('request_access'); } catch (_) {}
      await c.auth.signOut();
      return { status: 'pending' };
    }
    // customer: approved at once with the customer role, decided by the database function, not by this form
    var rc = await c.rpc('register_customer');
    if (rc.error) { await c.auth.signOut(); throw fail('create_failed', rc.error.message); }
    var acc = await c.rpc('get_my_access');
    if (acc.error || !acc.data) { await c.auth.signOut(); throw fail('create_failed'); }
    return { status: 'customer', data: acc.data };
  }

  /* ---- login form (capture on the section so it runs before the old local handler) ---- */
  /* Create account: first ask who is signing up (customer / team member), then show the matching short form. */
  function wireKindToggle() {
    var rf = document.getElementById('registerForm');
    if (!rf || rf.__kind) return;
    rf.__kind = true; rf.dataset.kind = '';
    var st = document.createElement('style');
    st.textContent =
      '#registerForm .acct-choose{display:none;margin:14px 0 0}' +
      '#registerForm[data-kind=""] .acct-choose{display:block}' +
      '#registerForm[data-kind=""] label.field,#registerForm[data-kind=""] button.btn.primary,#registerForm[data-kind=""] .app-google-login,#registerForm[data-kind=""] .acct-kind-hint,#registerForm[data-kind=""] .acct-kind-back{display:none!important}' +
      '#registerForm .acct-choice{display:block;width:100%;box-sizing:border-box;text-align:left;margin:0 0 12px;padding:16px 18px;border:1px solid var(--line);border-radius:14px;background:var(--soft);color:var(--ink);font:inherit;cursor:pointer}' +
      '#registerForm .acct-choice:hover,#registerForm .acct-choice:focus-visible{border-color:var(--brand);outline:2px solid var(--brand);outline-offset:1px}' +
      '#registerForm .acct-choice b{display:block;font-size:16px;margin-bottom:3px}' +
      '#registerForm .acct-choice span{display:block;font-size:13px;color:var(--sub)}' +
      '#registerForm .acct-kind-hint{margin:10px 0 0;font-size:13px;color:var(--sub);text-align:center}' +
      '#registerForm .acct-kind-back{display:block;margin:12px auto 0;background:none;border:0;padding:6px 8px;font:inherit;font-size:13px;font-weight:600;color:var(--brand);text-decoration:underline;cursor:pointer}' +
      'body.dark #registerForm .acct-kind-back{color:#7fe0c3}';
    document.head.appendChild(st);

    var choose = document.createElement('div'); choose.className = 'acct-choose'; choose.setAttribute('role', 'group'); choose.setAttribute('aria-label', tr('c.who'));
    choose.innerHTML =
      '<button type="button" class="acct-choice" data-kind="customer"><b data-t="c.cust_t"></b><span data-t="c.cust_s"></span></button>' +
      '<button type="button" class="acct-choice" data-kind="staff"><b data-t="c.staff_t"></b><span data-t="c.staff_s"></span></button>';
    var hint = document.createElement('p'); hint.className = 'acct-kind-hint'; hint.id = 'acctKindHint';
    var back = document.createElement('button'); back.type = 'button'; back.className = 'acct-kind-back'; back.id = 'acctKindBack'; back.textContent = tr('c.back');

    var first = rf.querySelector('label.field');
    if (first) { first.parentNode.insertBefore(choose, first); first.parentNode.insertBefore(hint, first); }
    var foot = rf.querySelector('.login-foot');
    if (foot) foot.parentNode.insertBefore(back, foot); else rf.appendChild(back);
    var submit = rf.querySelector('button.btn.primary');

    function apply() {
      var k = rf.dataset.kind;
      hint.textContent = k === 'staff' ? tr('c.hint_staff') : tr('c.hint_cust');
      if (submit) submit.textContent = k === 'staff' ? tr('c.btn_staff') : tr('c.btn_cust');
      choose.setAttribute('aria-label', tr('c.who'));
      back.textContent = tr('c.back');
      choose.querySelectorAll('[data-t]').forEach(function (e) { e.textContent = tr(e.dataset.t); });
    }
    function setKind(k) { rf.dataset.kind = k; apply(); if (k) { var i = rf.querySelector('label.field input'); if (i) i.focus(); } }
    choose.addEventListener('click', function (e) { var b = e.target.closest('.acct-choice'); if (b) setKind(b.dataset.kind); });
    back.addEventListener('click', function () { setKind(''); });
    apply();
    new MutationObserver(apply).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });   // language changed
    // every time the Create account tab is opened, start from the question again
    if (typeof window.openPublicLogin === 'function' && !window.openPublicLogin.__acct) {
      var op = window.openPublicLogin;
      window.openPublicLogin = function (mode) {
        var r = op.apply(this, arguments);
        if (mode === 'register') { rf.dataset.kind = ''; apply(); }
        return r;
      };
      window.openPublicLogin.__acct = true;
    }
  }

  /* Google button: remember (this tab only) that it was pressed on the CUSTOMER sign-up form.
     The role is still decided by the database function register_customer, never by this flag. */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.app-google-login');
    if (!b) return;
    var rf = document.getElementById('registerForm');
    try {
      if (rf && rf.contains(b) && rf.dataset.kind === 'customer') sessionStorage.setItem('acct:google_kind', 'customer');
      else sessionStorage.removeItem('acct:google_kind');
    } catch (_) {}
  }, true);
  window.ACCOUNT_API = { startSession: startSession, tr: tr };

  function wireForms() {
    wireKindToggle();
    var view = document.getElementById('loginView');
    if (!view || view.__acctauth) return;
    view.__acctauth = true;
    view.addEventListener('submit', async function (e) {
      var f = e.target;
      if (!f || f.id !== 'loginForm') return;
      e.preventDefault(); e.stopPropagation();
      var id = document.getElementById('loginId').value, pw = document.getElementById('loginPw').value;
      var btn = f.querySelector('button.btn.primary'); if (btn) btn.disabled = true;
      try {
        var data = await signIn(id, pw);
        startSession(data);
        return;
      } catch (err) {
        var code = err && err.code;
        say(MSG[code] || (typeof t === 'function' ? t('login.invalid') : MSG.invalid));
      } finally { if (btn) btn.disabled = false; }
    }, true);
  }

  window.registerPublicCustomer = async function (event) {
    event.preventDefault();
    var f = event.target, d = new FormData(f);
    var c = await whenClient(2500);
    if (!c) { say(MSG.offline); return; }
    var btn = f.querySelector('button.btn.primary'); if (btn) btn.disabled = true;
    try {
      var kind = f.dataset.kind === 'staff' ? 'staff' : (f.dataset.kind === 'customer' ? 'customer' : '');
      if (!kind) return;
      var res = await signUp(d.get('name'), d.get('email'), d.get('password'), kind);
      f.reset();
      if (res.status === 'customer') { say(MSG.customer_ready); startSession(res.data); return; }
      say(MSG.created);
      if (typeof openPublicLogin === 'function') openPublicLogin('login');
    } catch (err) {
      say(MSG[err && err.code] || MSG.create_failed);
    } finally { if (btn) btn.disabled = false; }
  };

  /* Sign out of the database too, not just this tab. */
  function wrapLogout() {
    if (typeof AUTH === 'undefined' || AUTH.__acctwrapped) return;
    AUTH.__acctwrapped = true;
    var orig = AUTH.logout;
    AUTH.logout = function () {
      var self = this, done = false;
      function go() { if (done) return; done = true; orig.call(self); }
      var c = client();
      if (!c) return go();
      setTimeout(go, 1500);
      Promise.resolve(c.auth.signOut()).then(go, go);
    };
  }

  /* Re-open: a valid database session but a fresh tab (sessionStorage is per tab). */
  async function restore() {
    try {
      if (sessionStorage.getItem('vs_user')) return;
      if (location.hash && /access_token|error=|type=/.test(location.hash)) return;   // Google return is handled elsewhere
      var c = await whenClient(8000);
      if (!c) return;
      var s = await c.auth.getSession();
      if (!s.data || !s.data.session) return;
      var d = await checkAccess(c);
      startSession(d);
    } catch (_) { /* stay on the public page */ }
  }

  /* ---- Settings > Accounts (admin) ---- */
  var CARD = 'acctAccountsCard';
  (function(){var st=document.createElement("style");st.textContent=
    "#acctAccountsCard{grid-column:1/-1;width:100%;box-sizing:border-box}"+
    "#acctAccountsCard h3{margin:18px 0 8px;font-size:14px}"+
    "#acctAccountsCard .ux-account-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;padding:10px 12px;margin:0 0 8px;border:1px solid var(--line);border-radius:12px;background:var(--soft)}"+
    "#acctAccountsCard .ux-account-row>div{flex:1 1 180px;min-width:150px}"+
    "#acctAccountsCard .ux-account-row b{display:block}"+
    "#acctAccountsCard .ux-account-row small{display:block;color:var(--sub)}"+
    "#acctAccountsCard select{flex:0 0 auto;width:auto;min-width:120px;padding:7px 8px;border:1px solid var(--line);border-radius:8px;background:var(--panel);color:var(--ink)}"+
    "#acctAccountsCard .btn.sm{flex:0 0 auto;width:auto;white-space:nowrap}"+
    "#acctAccountsCard .btn.danger{background:#fde8e8;color:#8f1d1d}"+
    "body.dark #acctAccountsCard .btn.danger{background:#4a1f1f;color:#fecaca}"+
    "body.dark #acctAccountsCard .btn.soft{background:#2b4a40;color:#e1f7ee}";
    document.head.appendChild(st)})();
  function roleSelect(cur, attr) {
    return '<select ' + attr + ' aria-label="' + esc(tr('a.role')) + '">' + ROLES.map(function (r) {
      return '<option value="' + r + '"' + (r === cur ? ' selected' : '') + '>' + esc(tr('r.' + r)) + '</option>';
    }).join('') + '</select>';
  }
  async function loadCard(card) {
    var c = client();
    if (!c) { card.innerHTML = '<h2>' + esc(tr('a.title')) + '</h2><p class="muted">' + esc(MSG.offline) + '</p>'; return; }
    var s = await c.auth.getSession();
    if (!s.data || !s.data.session) {
      card.innerHTML = '<h2>' + esc(tr('a.title')) + '</h2><p class="muted">' + esc(tr('a.no_session')) + '</p>';
      return;
    }
    var reqs = await c.rpc('list_access_requests');
    var mems = await c.rpc('list_members');
    var R = Array.isArray(reqs.data) ? reqs.data : [], M = Array.isArray(mems.data) ? mems.data : [];
    if (reqs.error || mems.error) { card.innerHTML = '<h2>' + esc(tr('a.title')) + '</h2><p class="muted">' + esc(tr('a.load_err')) + esc((reqs.error || mems.error).message) + '</p>'; return; }
    var h = '<h2>' + esc(tr('a.title')) + '</h2><p class="muted">' + esc(tr('a.intro')) + '</p>';
    h += '<h3>' + esc(tr('a.pending')) + ' (' + R.length + ')</h3>';
    if (!R.length) h += '<p class="muted">' + esc(tr('a.none_pending')) + '</p>';
    h += R.map(function (r) {
      return '<div class="ux-account-row" data-req="' + esc(r.id) + '" data-uid="' + esc(r.userId) + '" data-login="' + esc(r.username || r.email) + '">' +
        '<div><b>' + esc(r.displayName || r.username || r.email) + '</b><small>' + esc(r.username ? '@' + r.username : r.email) + '</small></div>' +
        roleSelect('staff', 'data-role') +
        '<button class="btn sm primary" data-act="approve">' + esc(tr('a.approve')) + '</button>' +
        '<button class="btn sm soft" data-act="reject">' + esc(tr('a.reject')) + '</button>' +
        '<button class="btn sm danger" data-act="delete">' + esc(tr('a.delete')) + '</button></div>';
    }).join('');
    var CU = M.filter(function (m) { return m.role === 'customer'; });
    var SM = M.filter(function (m) { return m.role !== 'customer'; });
    function memberRow(m) {
      var login = m.username || m.email || '';
      return '<div class="ux-account-row" data-uid="' + esc(m.userId) + '" data-login="' + esc(login) + '" data-name="' + esc(m.displayName || '') + '">' +
        '<div><b>' + esc(m.displayName || login) + '</b><small>' + esc(m.username ? '@' + m.username : (m.email || '')) + (m.isActive ? '' : tr('a.deactivated')) + (m.role ? '' : tr('a.noaccess')) + '</small></div>' +
        roleSelect(m.role || 'staff', 'data-role') +
        (m.role ? '<button class="btn sm soft" data-act="role">' + esc(tr('a.save_role')) + '</button>' : '<button class="btn sm primary" data-act="role">' + esc(tr('a.give')) + '</button>') +
        '<button class="btn sm soft" data-act="rename">' + esc(tr('a.rename')) + '</button>' +
        '<button class="btn sm ' + (m.isActive ? 'danger' : 'soft') + '" data-act="toggle" data-active="' + (m.isActive ? '1' : '0') + '">' + esc(m.isActive ? tr('a.deactivate') : tr('a.activate')) + '</button>' +
        (m.role ? '<button class="btn sm soft" data-act="remove">' + esc(tr('a.remove')) + '</button>' : '') +
        '<button class="btn sm danger" data-act="delete">' + esc(tr('a.delete')) + '</button></div>';
    }
    h += '<h3>' + esc(tr('a.members')) + ' (' + SM.length + ')</h3>';
    h += SM.map(memberRow).join('');
    h += '<h3>' + esc(tr('a.customers')) + ' (' + CU.length + ')</h3>';
    if (!CU.length) h += '<p class="muted">' + esc(tr('a.none_cust')) + '</p>';
    h += CU.map(memberRow).join('');
    h += '<p class="muted" id="acctAccMsg" role="status"></p>';
    card.innerHTML = h;
  }
  async function act(card, btn) {
    var c = client(), row = btn.closest('[data-uid]'); if (!c || !row) return;
    var uid = row.dataset.uid, login = row.dataset.login, a = btn.dataset.act;
    var role = (row.querySelector('[data-role]') || {}).value;
    var r;
    if (a === 'approve') r = await c.rpc('set_member', { p_login: login, p_role: role });
    else if (a === 'reject') r = await c.rpc('reject_access_request', { p_id: row.dataset.req });
    else if (a === 'role') r = await c.rpc('set_member', { p_login: login, p_role: role });
    else if (a === 'rename') {
      var n = prompt(tr('a.display_name'), row.dataset.name || ''); if (n === null) return;
      r = await c.rpc('update_member', { p_user_id: uid, p_display_name: n });
    }
    else if (a === 'toggle') r = await c.rpc('update_member', { p_user_id: uid, p_active: btn.dataset.active !== '1' });
    else if (a === 'remove') { if (!confirm(tr('a.confirm_remove', { x: login }))) return; r = await c.rpc('remove_member', { p_login: login }); }
    else if (a === 'delete') {
      if (!confirm(tr('a.confirm_delete', { x: login }))) return;
      r = await c.rpc('delete_account', { p_user_id: uid });
      if (!r.error && r.data === 'in_use') { say(tr('a.in_use')); return; }
    }
    if (r && r.error) { say((r.error.message || tr('a.failed')).replace(/^.*?:\s*/, '')); return; }
    await loadCard(card);
  }
  function ensureCard() {
    if (typeof AUTH === 'undefined' || AUTH.role !== 'admin') return;
    var host = document.getElementById('uxAccountCard');
    if (!host || document.getElementById(CARD)) return;
    var card = document.createElement('section');
    card.id = CARD; card.className = host.className || 'card';
    host.parentNode.insertBefore(card, host.nextSibling);
    card.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-act]'); if (b) { b.disabled = true; act(card, b).finally(function () { b.disabled = false; }); }
    });
    card.innerHTML = '<h2>' + esc(tr('a.title')) + '</h2><p class="muted">' + esc(tr('a.loading')) + '</p>';
    loadCard(card).catch(function (err) { card.innerHTML = '<h2>' + esc(tr('a.title')) + '</h2><p class="muted">' + esc(err && err.message) + '</p>'; });
  }

  function init() {
    wireForms();
    wrapLogout();
    restore();
    new MutationObserver(ensureCard).observe(document.body, { childList: true, subtree: true });
    ensureCard();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
