/* App shell: hash router, role-based navigation, notifications, global search, theme, logout and boot.
   Public routes (#/, #/features, #/about, #/contact) use EV.publicPages.render.
   Auth routes (#/login, #/register, #/forgot) use EV.auth.render*.
   Everything else needs a session and is rendered inside the app shell.
   Every sidebar route maps 1:1 to an existing page renderer; page modules draw their own breadcrumbs. */
(function () {
  const { store, h, ui, auth, dashboards, pages, publicPages } = window.EV;
  const { esc, toast, closeModal } = ui;

  const $ = sel => document.querySelector(sel);
  const pub = $('#public-view');
  const authView = $('#auth-view');
  const appView = $('#app-view');
  const appMain = $('#app-main');
  const sidebarNav = $('#sidebar-nav');
  const mobileNav = $('#mobile-nav');

  /* ---------- Route table ----------
     access: list of roles allowed (omit = any signed-in user).
     render(params) draws the page into #app-main (page modules close over appMain). */
  const ALL = ['admin', 'teacher', 'student', 'parent', 'accountant'];
  const ADMIN_ACC = ['admin', 'accountant'];

  const NAV = [
    { section: 'Overview' },
    { path: '#/dashboard', label: 'Dashboard', icon: '🏠', roles: ALL, render: () => dashboards.render(auth.currentUser()) },

    { section: 'People' },
    { path: '#/students', label: 'Students', icon: '🎓', roles: ['admin', 'teacher', 'parent'], render: (p) => pages.students.list(appMain, p) },
    { path: '#/teachers', label: 'Teachers', icon: '👩‍🏫', roles: ['admin'], render: () => pages.teachers.list(appMain) },
    { path: '#/classes', label: 'Classes', icon: '🏫', roles: ['admin', 'teacher'], render: () => pages.classes.list(appMain) },
    { path: '#/parents', label: 'Parents', icon: '👨‍👩‍👧', roles: ['admin'], render: () => pages.parents.list(appMain) },
    { path: '#/admissions', label: 'Admissions', icon: '📝', roles: ['admin'], render: () => pages.admissions.list(appMain) },

    { section: 'Academics' },
    { path: '#/attendance', label: 'Attendance', icon: '🗓️', roles: ['admin', 'teacher'], render: (p) => pages.attendance.list(appMain, p) },
    { path: '#/timetable', label: 'Timetable', icon: '⏰', roles: ['admin', 'teacher', 'student'], render: (p) => pages.timetable.list(appMain, p) },
    { path: '#/assignments', label: 'Assignments', icon: '📚', roles: ['admin', 'teacher', 'student'], render: () => pages.assignments.list(appMain) },
    { path: '#/questions', label: 'Question bank', icon: '❓', roles: ['admin', 'teacher'], render: () => pages.questions.list(appMain) },
    { path: '#/exams', label: 'Exams', icon: '📋', roles: ['admin', 'teacher', 'student', 'parent'], render: () => pages.exams.list(appMain) },
    { path: '#/results', label: 'Results', icon: '📈', roles: ['admin', 'teacher', 'student', 'parent'], render: (p) => pages.results.list(appMain, p) },

    { section: 'Finance' },
    { path: '#/fees', label: 'Fee structures', icon: '💳', roles: ['admin', 'accountant', 'parent'], render: () => pages.finance.fees(appMain) },
    { path: '#/invoices', label: 'Invoices', icon: '🧾', roles: ['admin', 'accountant', 'parent'], render: (p) => pages.finance.invoices(appMain, p) },
    { path: '#/payments', label: 'Payments', icon: '💰', roles: ADMIN_ACC, render: () => pages.finance.payments(appMain) },
    { path: '#/expenses', label: 'Expenses', icon: '🧮', roles: ADMIN_ACC, render: () => pages.finance.expenses(appMain) },
    { path: '#/payroll', label: 'Payroll', icon: '👥', roles: ADMIN_ACC, render: () => pages.finance.payroll(appMain) },

    { section: 'Campus' },
    { path: '#/library', label: 'Library', icon: '📖', roles: ['admin', 'teacher', 'student'], render: () => pages.misc.library(appMain) },
    { path: '#/transport', label: 'Transport', icon: '🚌', roles: ['admin', 'parent'], render: () => pages.misc.transport(appMain) },
    { path: '#/parent-portal', label: 'Parent portal', icon: '🏡', roles: ['admin', 'parent'], render: () => pages.misc.parentPortal(appMain) },
    { path: '#/reports', label: 'Reports', icon: '📊', roles: ['admin', 'accountant', 'teacher'], render: () => pages.misc.reports(appMain) },
    { path: '#/announcements', label: 'Announcements', icon: '📢', roles: ALL, render: () => pages.misc.announcements(appMain) },
    { path: '#/notifications', label: 'Notifications', icon: '🔔', roles: ALL, render: () => pages.misc.notifications(appMain) },

    { section: 'Account' },
    { path: '#/profile', label: 'My profile', icon: '👤', roles: ALL, render: () => pages.misc.profile(appMain) },
    { path: '#/settings', label: 'Settings', icon: '⚙️', roles: ['admin'], render: () => pages.misc.settings(appMain) },
  ];

  /* Dynamic routes that are not in the sidebar (student profile pages). */
  const EXTRA = [
    { match: /^#\/students\/([^/?#]+)$/, roles: ['admin', 'teacher', 'parent'], render: (m, p) => pages.students.profile(appMain, m[1], p) },
  ];

  const MOBILE = ['#/dashboard', '#/attendance', '#/students', '#/notifications', '#/profile'];
  const PUBLIC_PATHS = ['#/', '#', '#/features', '#/about', '#/contact'];
  const AUTH_PATHS = ['#/login', '#/register', '#/forgot'];

  /* ---------- Helpers ---------- */
  function parseHash() {
    const raw = location.hash || '#/';
    const [path, query] = raw.split('?');
    return { path: path || '#/', params: new URLSearchParams(query || '') };
  }

  function setView(name) {
    pub.classList.toggle('hidden', name !== 'public');
    authView.classList.toggle('hidden', name !== 'auth');
    appView.classList.toggle('hidden', name !== 'app');
  }

  function allowedNav(user) {
    return NAV.filter(item => item.section || !item.roles || item.roles.includes(user.role));
  }

  function routeFor(path, user) {
    const entry = NAV.find(n => n.path === path);
    if (entry && entry.render) {
      const allowed = !entry.roles || entry.roles.includes(user.role);
      return { entry, forbidden: !allowed };
    }
    for (const x of EXTRA) {
      const m = path.match(x.match);
      if (m) return { entry: { render: (p) => x.render(m, p) }, forbidden: !x.roles.includes(user.role) };
    }
    return { entry: null, forbidden: false, missing: true };
  }

  /* ---------- Shell: sidebar, mobile nav, profile ---------- */
  function renderShell(user, path) {
    const items = allowedNav(user);
    sidebarNav.innerHTML = items.map(n => n.section
      ? `<div class="nav-section">${esc(n.section)}</div>`
      : `<button class="nav-item ${n.path === path ? 'active' : ''}" data-nav="${n.path}" title="${esc(n.label)}">
           <span class="ico" aria-hidden="true">${n.icon}</span><span class="lbl">${esc(n.label)}</span></button>`).join('');

    const quick = MOBILE.map(p => NAV.find(n => n.path === p)).filter(n => n && (!n.roles || n.roles.includes(user.role)));
    mobileNav.innerHTML = quick.map(n => `<button class="${n.path === path ? 'active' : ''}" data-nav="${n.path}" aria-label="${esc(n.label)}">
        <span aria-hidden="true">${n.icon}</span>${esc(n.label.split(' ')[0])}</button>`).join('');

    $('#profile-name').textContent = user.name;
    $('#profile-role').textContent = auth.ROLE_LABELS[user.role] || user.role;
    $('#profile-initials').textContent = h.initials(user.name);
    document.querySelector('.sidebar .brand-name').textContent = (store.get().school.name || 'EDUVERSE').split(' ')[0].toUpperCase();
  }

  function updateActive(path) {
    document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.nav === path));
    document.querySelectorAll('.mobile-nav button').forEach(b => b.classList.toggle('active', b.dataset.nav === path));
  }

  function breadcrumbs(path) {
    const entry = NAV.find(n => n.path === path);
    const label = entry ? entry.label : 'Page';
    return `<div class="gap-row small muted mb"><a href="#/dashboard">Home</a> › <span>${esc(label)}</span></div>`;
  }

  /* ---------- Notifications ---------- */
  function renderNotifications() {
    const list = store.all('notifications').slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
    const unread = store.all('notifications').filter(n => !n.read).length;
    $('#notif-dot').style.display = unread ? 'block' : 'none';
    $('#notif-list').innerHTML = list.length
      ? list.map(n => `<div class="notif-item ${n.read ? '' : 'unread'}">${esc(n.text)}<div class="small muted">${esc(n.date)}</div></div>`).join('')
      : ui.emptyState('No notifications', '', '🔔');
  }

  /* ---------- Global search ---------- */
  function searchIndex(user) {
    const items = [];
    if (['admin', 'teacher', 'parent'].includes(user.role)) {
      store.all('students').forEach(s => items.push({ label: s.name, sub: 'Student · ' + h.className(s.classId), href: '#/students/' + s.id }));
    }
    if (user.role === 'admin') {
      store.all('teachers').forEach(t => items.push({ label: t.name, sub: 'Teacher · ' + t.empId, href: '#/teachers' }));
    }
    if (ADMIN_ACC.includes(user.role) || user.role === 'parent') {
      store.all('invoices').forEach(i => items.push({ label: i.no + ' · ' + h.studentName(i.studentId), sub: 'Invoice · ' + h.money(h.invoiceBalance(i)) + ' due', href: '#/invoices' }));
    }
    store.all('books').forEach(b => items.push({ label: b.title, sub: 'Library · ' + b.author, href: '#/library' }));
    return items;
  }

  function bindSearch() {
    const input = $('#global-search');
    const box = $('#search-results');
    input.addEventListener('input', () => {
      const q = input.value.trim().toLowerCase();
      const user = auth.currentUser();
      if (!q || !user) { box.classList.add('hidden'); box.innerHTML = ''; return; }
      const hits = searchIndex(user).filter(x => (x.label + ' ' + x.sub).toLowerCase().includes(q)).slice(0, 8);
      box.innerHTML = hits.length
        ? hits.map(x => `<div class="search-item" data-href="${x.href}"><span>${esc(x.label)}</span><span class="small muted">${esc(x.sub)}</span></div>`).join('')
        : '<div class="search-item muted">No matches</div>';
      box.classList.remove('hidden');
    });
    box.addEventListener('click', e => {
      const item = e.target.closest('[data-href]');
      if (!item) return;
      location.hash = item.dataset.href;
      input.value = ''; box.classList.add('hidden');
    });
    document.addEventListener('click', e => {
      if (!e.target.closest('.global-search')) box.classList.add('hidden');
    });
  }

  /* ---------- Dropdowns, theme, logout, sidebar ---------- */
  function togglePanel(btn, panel, onOpen) {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const willOpen = panel.classList.contains('hidden');
      document.querySelectorAll('.dropdown').forEach(d => d.classList.add('hidden'));
      panel.classList.toggle('hidden', !willOpen);
      if (willOpen && onOpen) onOpen();
    });
    panel.addEventListener('click', e => e.stopPropagation());
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    store.get().school.theme = theme;
    store.save();
  }

  function bindChrome() {
    togglePanel($('#notif-btn'), $('#notif-panel'), renderNotifications);
    togglePanel($('#profile-btn'), $('#profile-panel'));
    document.addEventListener('click', () => document.querySelectorAll('.dropdown').forEach(d => d.classList.add('hidden')));

    $('#mark-read').addEventListener('click', () => {
      store.all('notifications').forEach(n => store.update('notifications', n.id, { read: true }));
      renderNotifications();
    });

    document.querySelectorAll('[data-theme-toggle]').forEach(b => b.addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      toast('Theme: ' + next, 'success');
    }));

    const doLogout = () => {
      auth.logout();
      toast('You have been logged out', 'success');
      location.hash = '#/login';
    };
    $('#logout-btn').addEventListener('click', doLogout);
    $('#logout-btn-2').addEventListener('click', doLogout);

    $('#sidebar-toggle').addEventListener('click', () => {
      const collapsed = appView.classList.toggle('collapsed');
      $('#sidebar-toggle').textContent = collapsed ? '⇥' : '⇤';
      $('#sidebar-toggle').setAttribute('aria-label', collapsed ? 'Expand sidebar' : 'Collapse sidebar');
    });
    $('#mobile-menu').addEventListener('click', () => $('#sidebar').classList.toggle('open'));

    /* Delegated navigation for every data-nav button, anywhere in the app. */
    document.addEventListener('click', e => {
      const el = e.target.closest('[data-nav]');
      if (!el) return;
      e.preventDefault();
      const target = el.dataset.nav;
      $('#sidebar').classList.remove('open');
      if (location.hash === target) route(); else location.hash = target;
    });

    /* Close the modal when clicking the backdrop or pressing Escape. */
    $('#modal-backdrop').addEventListener('click', e => { if (e.target.id === 'modal-backdrop') closeModal(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

    $('#year').textContent = new Date().getFullYear();
  }

  /* ---------- Router ----------
     Hash-based, so browser refresh, Back and Forward work on every page. */
  function route() {
    const { path, params } = parseHash();
    const user = auth.currentUser();

    /* Public marketing pages, always reachable. */
    if (PUBLIC_PATHS.includes(path)) {
      setView('public');
      document.title = 'EDUVERSE – School Management System';
      publicPages.render(path.replace(/^#\/?/, ''));
      window.scrollTo(0, 0);
      return;
    }

    /* Auth pages: signed-in users go to the dashboard. */
    if (AUTH_PATHS.includes(path)) {
      if (user) { location.hash = '#/dashboard'; return; }
      setView('auth');
      document.title = (path === '#/login' ? 'Log in' : path === '#/register' ? 'Register' : 'Reset password') + ' · EDUVERSE';
      if (path === '#/login') auth.renderLogin();
      else if (path === '#/register') auth.renderRegister();
      else auth.renderForgot();
      return;
    }

    /* Everything else needs a session. */
    if (!user) {
      toast('Please log in to continue', 'warning');
      location.hash = '#/login';
      return;
    }

    setView('app');
    renderShell(user, path);
    renderNotifications();

    if (path === '#/dashboard') {
      document.title = 'Dashboard · EDUVERSE';
      appMain.innerHTML = breadcrumbs(path) + dashboards.render(user);
    } else {
      const r = routeFor(path, user);
      if (r.missing) {
        document.title = 'Page not found · EDUVERSE';
        appMain.innerHTML = breadcrumbs('Not found') + ui.emptyState('Page not found', 'The link may be broken or the page was moved.', '🔍')
          + `<div class="gap-row mt"><button class="btn btn-primary" data-nav="#/dashboard">Go to dashboard</button></div>`;
      } else if (r.forbidden) {
        document.title = 'Access denied · EDUVERSE';
        appMain.innerHTML = breadcrumbs('Access denied') + ui.emptyState('You do not have access to this page', 'Ask the school administrator if you need it.', '🔒')
          + `<div class="gap-row mt"><button class="btn btn-primary" data-nav="#/dashboard">Go to dashboard</button></div>`;
      } else {
        const entry = NAV.find(n => n.path === path);
        document.title = (entry ? entry.label : 'Page') + ' · EDUVERSE';
        /* Page modules render their own breadcrumbs and draw into #app-main. */
        appMain.innerHTML = '';
        r.entry.render(params);
      }
    }

    updateActive(path);
    appMain.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  /* ---------- Boot ---------- */
  function boot() {
    store.get();
    applyTheme(store.get().school.theme || 'light');
    bindChrome();
    bindSearch();
    window.addEventListener('hashchange', route);
    if (!location.hash) location.hash = '#/';
    route();
  }

  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', boot) : boot();
})();