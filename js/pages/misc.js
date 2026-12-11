/* Misc modules: library, transport, parent portal, reports & analytics, announcements,
   notifications, settings and profile. Exposes window.EV.pages.misc.
   Every page follows the same pattern used in students.js / academics.js / finance.js. */
(function () {
  const { store, h, ui, auth, dashboards } = window.EV;
  const { esc, pageHead, statusPill, emptyState, formHTML, readForm, openModal, closeModal, confirmDialog, downloadCSV, toast, barChart, donut, statCard } = ui;

  function crumbs(label) {
    return `<div class="gap-row small muted mb"><a href="#/dashboard">Dashboard</a> › <span>${esc(label)}</span></div>`;
  }
  function navRow(prev, next) {
    return `<div class="gap-row mt" style="justify-content:space-between">
      ${prev ? `<button class="btn btn-outline" data-nav="${prev}">← Back</button>` : '<span></span>'}
      <div class="gap-row"><button class="btn btn-outline" data-nav="#/dashboard">Dashboard</button>
      ${next ? `<button class="btn btn-primary" data-nav="${next}">Next →</button>` : ''}</div></div>`;
  }
  function filterBox(id, placeholder) {
    return `<input id="${id}" type="search" placeholder="${placeholder}" aria-label="${placeholder}" style="max-width:280px" />`;
  }
  function bindFilter(root, inputId, rowSel) {
    const box = root.querySelector('#' + inputId);
    if (!box) return;
    box.addEventListener('input', () => {
      const q = box.value.trim().toLowerCase();
      root.querySelectorAll(rowSel).forEach(r => { r.style.display = r.textContent.toLowerCase().includes(q) ? '' : 'none'; });
    });
  }
  function currentRole() {
    const u = auth.currentUser();
    return u ? u.role : 'student';
  }

  /* ---------- Library ---------- */
  function libraryPage(root) {
    const books = store.all('books');
    const issued = store.all('issues');
    const available = books.reduce((s, b) => s + b.available, 0);
    root.innerHTML = `
      ${crumbs('Library')}
      ${pageHead('Library management', books.length + ' titles · ' + available + ' copies available', `<button class="btn btn-outline" id="lb-export">Export CSV</button><button class="btn btn-primary" id="lb-add">+ Add book</button>`)}
      <div class="grid grid-4 mb">
        ${statCard('Titles', books.length, '📚', 'var(--blue)', '')}
        ${statCard('Available copies', available, '✅', 'var(--success)', '')}
        ${statCard('Issued now', issued.filter(i => !i.returned).length, '📤', 'var(--warning)', '')}
        ${statCard('Overdue returns', issued.filter(i => !i.returned && i.due < h.today()).length, '⏰', 'var(--danger)', '')}
      </div>
      <div class="card">
        <div class="gap-row mb">${filterBox('lb-search', 'Search title, author or ISBN…')}</div>
        <div class="table-wrap"><table><thead><tr><th>Title</th><th>Author</th><th>ISBN</th><th>Category</th><th>Copies</th><th>Available</th><th></th></tr></thead>
          <tbody>${books.map(b => `<tr class="lb-row"><td><strong>${esc(b.title)}</strong></td><td>${esc(b.author)}</td><td>${esc(b.isbn)}</td><td>${esc(b.category)}</td>
            <td>${b.copies}</td><td>${b.available > 0 ? `<span class="pill success">${b.available}</span>` : '<span class="pill danger">0</span>'}</td>
            <td class="gap-row"><button class="btn btn-sm btn-success" data-issue="${b.id}" ${b.available < 1 ? 'disabled' : ''}>Issue</button>
            <button class="btn btn-sm btn-danger" data-del="${b.id}">Delete</button></td></tr>`).join('') ||
            `<tr><td colspan="7">${emptyState('No books in the catalogue', '', '📚')}</td></tr>`}</tbody></table></div>
      </div>
      <div class="card mt"><div class="card-head"><h3>Issued books</h3></div>
        <div class="table-wrap"><table><thead><tr><th>Book</th><th>Borrower</th><th>Issued</th><th>Due</th><th>Status</th><th></th></tr></thead>
          <tbody>${issued.filter(i => !i.returned).map(i => {
            const b = store.byId('books', i.bookId);
            const late = i.due < h.today();
            return `<tr><td>${esc(b ? b.title : '—')}</td><td>${esc(h.studentName(i.studentId))}</td><td>${esc(i.issued)}</td><td>${esc(i.due)}</td>
              <td>${late ? '<span class="pill danger">Overdue</span>' : '<span class="pill">On loan</span>'}</td>
              <td><button class="btn btn-sm btn-outline" data-return="${i.id}">Mark returned</button></td></tr>`;
          }).join('') || `<tr><td colspan="6">${emptyState('No books on loan', '', '📖')}</td></tr>`}</tbody></table></div></div>
      ${navRow('#/payroll', '#/transport')}`;

    bindFilter(root, 'lb-search', '.lb-row');
    root.querySelector('#lb-add').addEventListener('click', () => bookForm(() => libraryPage(root)));
    root.querySelector('#lb-export').addEventListener('click', () => downloadCSV('library.csv', [
      ['Title', 'Author', 'ISBN', 'Category', 'Copies', 'Available'], ...books.map(b => [b.title, b.author, b.isbn, b.category, b.copies, b.available]),
    ]));
    root.querySelectorAll('[data-issue]').forEach(b => b.addEventListener('click', () => issueForm(b.dataset.issue, () => libraryPage(root))));
    root.querySelectorAll('[data-return]').forEach(b => b.addEventListener('click', () => {
      const rec = store.byId('issues', b.dataset.return);
      store.update('issues', rec.id, { returned: true, returnedOn: h.today() });
      const book = store.byId('books', rec.bookId);
      store.update('books', book.id, { available: book.available + 1 });
      toast('Book returned', 'success'); libraryPage(root);
    }));
    root.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => confirmDialog('Remove this book from the catalogue?', () => {
      store.remove('books', b.dataset.del); toast('Book removed', 'success'); libraryPage(root);
    })));
  }

  function bookForm(done) {
    const fields = [
      { name: 'title', label: 'Title', required: true },
      { name: 'author', label: 'Author', required: true },
      { name: 'isbn', label: 'ISBN', required: true },
      { name: 'category', label: 'Category', type: 'select', required: true, options: ['Science', 'Languages', 'Social', 'Mathematics', 'Fiction', 'Other'].map(v => ({ value: v, label: v })) },
      { name: 'copies', label: 'Copies', type: 'number', min: 1, required: true },
    ];
    openModal(`<div class="modal-head"><h3>Add book</h3><button class="icon-btn" data-close>✕</button></div>
      <form id="bk-form" novalidate><div class="form-grid">${formHTML(fields, { copies: 1 })}</div>
      <div class="form-actions"><button class="btn btn-outline" type="button" data-close>Cancel</button><button class="btn btn-primary">Save</button></div></form>`,
      m => m.querySelector('#bk-form').addEventListener('submit', e => {
        e.preventDefault();
        const r = readForm(e.target, fields);
        if (!r.ok) return;
        store.add('books', Object.assign(r.data, { available: r.data.copies }));
        closeModal(); toast('Book added', 'success'); done();
      }));
  }

  function issueForm(bookId, done) {
    const book = store.byId('books', bookId);
    const fields = [
      { name: 'studentId', label: 'Student', type: 'select', required: true, options: store.all('students').map(s => ({ value: s.id, label: s.name + ' (' + s.studentId + ')' })) },
      { name: 'due', label: 'Return by', type: 'date', required: true },
    ];
    openModal(`<div class="modal-head"><h3>Issue · ${esc(book.title)}</h3><button class="icon-btn" data-close>✕</button></div>
      <form id="is-form" novalidate><div class="form-grid">${formHTML(fields, { due: h.daysFromNow(14) })}</div>
      <div class="form-actions"><button class="btn btn-outline" type="button" data-close>Cancel</button><button class="btn btn-success">Issue book</button></div></form>`,
      m => m.querySelector('#is-form').addEventListener('submit', e => {
        e.preventDefault();
        const r = readForm(e.target, fields);
        if (!r.ok) return;
        store.add('issues', { bookId, studentId: r.data.studentId, issued: h.today(), due: r.data.due, returned: false });
        store.update('books', bookId, { available: book.available - 1 });
        closeModal(); toast('Book issued', 'success'); done();
      }));
  }

  /* ---------- Transport ---------- */
  function transportPage(root) {
    const routes = store.all('routes');
    const riders = store.all('students').filter(s => s.routeId);
    root.innerHTML = `
      ${crumbs('Transport')}
      ${pageHead('Transport management', routes.length + ' routes · ' + riders.length + ' students using transport', `<button class="btn btn-primary" id="tr-add">+ New route</button>`)}
      <div class="grid grid-2">${routes.map(r => {
        const count = store.all('students').filter(s => s.routeId === r.id).length;
        return `<div class="card"><div class="card-head"><h3>${esc(r.name)}</h3><span class="pill purple">${esc(r.vehicle)}</span></div>
          <p class="small muted">Driver: ${esc(r.driver)} · ${esc(r.phone)}</p>
          <p class="small">Stops: ${esc(r.stops)}</p>
          <div class="gap-row mt"><span class="pill">${count}/${r.capacity} seats</span><span class="pill success">${h.money(r.fee)} / month</span>
          <button class="btn btn-sm btn-outline right" data-edit="${r.id}">Edit</button>
          <button class="btn btn-sm btn-danger" data-del="${r.id}">Delete</button></div></div>`;
      }).join('') || `<div class="card">${emptyState('No routes yet', 'Create a route to start transport.', '🚌')}</div>`}</div>
      ${navRow('#/library', '#/parent-portal')}`;

    root.querySelector('#tr-add').addEventListener('click', () => routeForm(null, () => transportPage(root)));
    root.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => routeForm(store.byId('routes', b.dataset.edit), () => transportPage(root))));
    root.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => confirmDialog('Delete this route?', () => {
      store.remove('routes', b.dataset.del); toast('Route deleted', 'success'); transportPage(root);
    })));
  }

  function routeForm(existing, done) {
    const fields = [
      { name: 'name', label: 'Route name', required: true },
      { name: 'vehicle', label: 'Vehicle number', required: true },
      { name: 'driver', label: 'Driver name', required: true },
      { name: 'phone', label: 'Driver phone', required: true },
      { name: 'stops', label: 'Stops (comma separated)', type: 'textarea', full: true, required: true },
      { name: 'capacity', label: 'Seats', type: 'number', min: 1, required: true },
      { name: 'fee', label: 'Monthly fee (PKR)', type: 'number', min: 0, required: true },
    ];
    openModal(`<div class="modal-head"><h3>${existing ? 'Edit route' : 'New route'}</h3><button class="icon-btn" data-close>✕</button></div>
      <form id="rt-form" novalidate><div class="form-grid">${formHTML(fields, existing || { capacity: 30, fee: 2500 })}</div>
      <div class="form-actions"><button class="btn btn-outline" type="button" data-close>Cancel</button><button class="btn btn-primary">Save</button></div></form>`,
      m => m.querySelector('#rt-form').addEventListener('submit', e => {
        e.preventDefault();
        const r = readForm(e.target, fields);
        if (!r.ok) return;
        if (existing) store.update('routes', existing.id, r.data); else store.add('routes', r.data);
        closeModal(); toast('Route saved', 'success'); done();
      }));
  }

  /* ---------- Parent portal ---------- */
  function parentPortalPage(root) {
    const user = auth.currentUser();
    const isParent = user && user.role === 'parent';
    const parents = store.all('parents');
    const parent = isParent ? store.byId('parents', user.refId) : parents[0];
    const kids = parent ? store.all('students').filter(s => parent.childIds.includes(s.id)) : [];
    const selected = (root.dataset && root.dataset.child) || (kids[0] || {}).id;
    const child = store.byId('students', selected) || kids[0];

    if (!parent || !child) {
      root.innerHTML = `${crumbs('Parent portal')}${pageHead('Parent portal', '', '')}<div class="card">${emptyState('No linked children', 'The office needs to verify your children first.', '👨‍👩‍👧')}</div>${navRow('#/transport', '#/reports')}`;
      return;
    }
    const att = store.all('attendance').filter(a => a.studentId === child.id);
    const ap = h.pct(att.filter(a => a.status === 'Present').length, att.length);
    const results = store.all('results').filter(r => r.studentId === child.id);
    const fees = store.all('invoices').filter(i => i.studentId === child.id);
    const msgs = store.all('announcements').filter(a => a.audience === 'Parents' || a.audience === 'All').slice(0, 4);

    root.innerHTML = `
      ${crumbs('Parent portal')}
      ${pageHead('Parent portal', 'Viewing ' + child.name + ' · ' + h.className(child.classId), '')}
      <div class="tabs">${kids.map(k => `<button class="tab ${k.id === child.id ? 'active' : ''}" data-child="${k.id}">${esc(k.name)}</button>`).join('')}</div>
      <div class="grid grid-4">
        ${statCard('Attendance', ap + '%', '🗓️', 'var(--success)', '')}
        ${statCard('Results', results.length, '📝', 'var(--blue)', results.length ? 'Latest published' : 'None yet')}
        ${statCard('Fee balance', h.money(fees.reduce((s, i) => s + h.invoiceBalance(i), 0)), '💳', 'var(--warning)', '')}
        ${statCard('Status', child.status, '🎓', 'var(--purple)', '')}
      </div>
      <div class="grid grid-2 mt">
        <div class="card"><div class="card-head"><h3>Results</h3></div>
          ${results.map(r => `<div class="list-item"><div class="meta"><strong>${esc(h.subjectName(r.subjectId))}</strong></div><span class="pill">${r.obtained}/${r.total}</span></div>`).join('') || emptyState('No results yet', '', '📝')}</div>
        <div class="card"><div class="card-head"><h3>Fees</h3><button class="link-btn" data-nav="#/invoices">Invoices</button></div>
          ${fees.map(i => `<div class="list-item"><div class="meta"><strong>${esc(i.title)}</strong><div class="muted small">Due ${esc(i.dueDate)}</div></div>
            <span>${h.money(h.invoiceBalance(i))}</span>${statusPill(i.status)}</div>`).join('') || emptyState('No invoices', '', '🧾')}</div>
      </div>
      <div class="card mt"><div class="card-head"><h3>Messages from school</h3><button class="link-btn" data-nav="#/announcements">All</button></div>
        ${msgs.map(m => `<div class="list-item"><span class="dot"></span><div class="meta"><strong>${esc(m.title)}</strong><div class="muted small">${esc(m.body)}</div></div><span class="small muted">${esc(m.date)}</span></div>`).join('') || emptyState('No messages', '', '📢')}</div>
      ${navRow('#/transport', '#/reports')}`;

    root.querySelectorAll('[data-child]').forEach(b => b.addEventListener('click', () => {
      root.dataset.child = b.dataset.child; parentPortalPage(root);
    }));
  }

  /* ---------- Reports & analytics ---------- */
  function reportsPage(root) {
    const students = store.all('students');
    const attAll = store.all('attendance');
    const payments = store.all('payments');
    const invoices = store.all('invoices');
    const billed = invoices.reduce((s, i) => s + i.amount - (i.discount || 0), 0);
    const collected = payments.reduce((s, p) => s + p.amount, 0);
    const byClass = store.all('classes').map(c => {
      const ids = students.filter(s => s.classId === c.id).map(s => s.id);
      const rows = attAll.filter(a => ids.includes(a.studentId));
      return { label: c.name.replace('Class ', 'C') + c.section, value: h.pct(rows.filter(r => r.status === 'Present').length, rows.length) };
    });
    const exams = store.all('exams').map(x => {
      const rs = store.all('results').filter(r => r.examId === x.id);
      const avg = rs.length ? Math.round(rs.reduce((s, r) => s + (r.obtained / r.total) * 100, 0) / rs.length) : 0;
      return { label: x.name, value: avg };
    });
    const reports = [
      { key: 'students', name: 'Student roster', rows: [['Name', 'ID', 'Class', 'Status'], ...students.map(s => [s.name, s.studentId, h.className(s.classId), s.status])] },
      { key: 'attendance', name: 'Attendance log', rows: [['Date', 'Student', 'Status'], ...attAll.map(a => [a.date, h.studentName(a.studentId), a.status])] },
      { key: 'fees', name: 'Fee ledger', rows: [['No', 'Student', 'Amount', 'Discount', 'Paid', 'Balance', 'Due'], ...invoices.map(i => [i.no, h.studentName(i.studentId), i.amount, i.discount || 0, i.paid, h.invoiceBalance(i), i.dueDate])] },
      { key: 'payments', name: 'Payments', rows: [['Receipt', 'Date', 'Student', 'Method', 'Amount'], ...payments.map(p => [p.receipt, p.date, h.studentName(p.studentId), p.method, p.amount])] },
    ];

    root.innerHTML = `
      ${crumbs('Reports & analytics')}
      ${pageHead('Reports & analytics', 'Live analysis from attendance, results and finance', `<button class="btn btn-outline" id="rp-print">Print</button>`)}
      <div class="grid grid-4">
        ${statCard('Students', students.length, '🎓', 'var(--blue)', '')}
        ${statCard('Collection rate', h.pct(collected, billed) + '%', '💰', 'var(--success)', h.money(collected) + ' collected')}
        ${statCard('Attendance records', attAll.length, '🗓️', 'var(--purple)', '')}
        ${statCard('Exams', store.all('exams').length, '📝', 'var(--cyan)', '')}
      </div>
      <div class="grid grid-2 mt">
        <div class="card"><div class="card-head"><h3>Attendance by class (%)</h3></div>${barChart(byClass, v => v + '%')}</div>
        <div class="card"><div class="card-head"><h3>Average score per exam (%)</h3></div>${exams.length ? barChart(exams, v => v + '%') : emptyState('No exams yet', '', '📝')}</div>
      </div>
      <div class="grid grid-2 mt">
        <div class="card"><div class="card-head"><h3>Fee collection</h3></div>
          <div class="grid" style="grid-template-columns:1fr 1fr;align-items:center">${donut(h.pct(collected, billed), 'var(--success)')}
          <div><p class="small muted">Billed</p><strong>${h.money(billed)}</strong><p class="small muted mt">Collected</p><strong>${h.money(collected)}</strong></div></div></div>
        <div class="card"><div class="card-head"><h3>Export reports</h3></div>
          ${reports.map(r => `<div class="list-item"><div class="meta"><strong>${esc(r.name)}</strong><div class="muted small">${r.rows.length - 1} rows</div></div>
            <button class="btn btn-sm btn-outline" data-report="${r.key}">Download CSV</button></div>`).join('')}</div>
      </div>
      ${navRow('#/results', '#/announcements')}`;

    root.querySelector('#rp-print').addEventListener('click', () => window.print());
    root.querySelectorAll('[data-report]').forEach(b => b.addEventListener('click', () => {
      const r = reports.find(x => x.key === b.dataset.report);
      downloadCSV(r.key + '.csv', r.rows);
    }));
  }

  /* ---------- Announcements ---------- */
  function announcementsPage(root) {
    const role = currentRole();
    const canPost = ['admin', 'teacher'].includes(role);
    const list = store.all('announcements').slice().sort((a, b) => b.date.localeCompare(a.date));
    root.innerHTML = `
      ${crumbs('Announcements')}
      ${pageHead('Announcements', list.length + ' notices', canPost ? `<button class="btn btn-primary" id="an-add">+ New announcement</button>` : '')}
      <div class="card">
        <div class="gap-row mb">${filterBox('an-search', 'Search announcements…')}</div>
        ${list.map(a => `<div class="an-row list-item"><span class="dot"></span>
          <div class="meta"><strong>${esc(a.title)}</strong><div class="muted small">${esc(a.body)}</div>
          <div class="small muted">By ${esc(a.author)} · for ${esc(a.audience)}</div></div>
          <span class="small muted">${esc(a.date)}</span>
          ${canPost ? `<button class="btn btn-sm btn-danger" data-del="${a.id}">Delete</button>` : ''}</div>`).join('') ||
          emptyState('No announcements', '', '📢')}
      </div>
      ${navRow('#/reports', '#/notifications')}`;

    bindFilter(root, 'an-search', '.an-row');
    if (canPost) {
      root.querySelector('#an-add').addEventListener('click', () => announcementForm(() => announcementsPage(root)));
      root.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => confirmDialog('Delete this announcement?', () => {
        store.remove('announcements', b.dataset.del); toast('Deleted', 'success'); announcementsPage(root);
      })));
    }
  }

  function announcementForm(done) {
    const user = auth.currentUser();
    const fields = [
      { name: 'title', label: 'Title', required: true, full: true },
      { name: 'audience', label: 'Audience', type: 'select', required: true, options: ['All', 'Students', 'Parents', 'Staff'].map(v => ({ value: v, label: v })) },
      { name: 'body', label: 'Message', type: 'textarea', required: true, full: true },
    ];
    openModal(`<div class="modal-head"><h3>New announcement</h3><button class="icon-btn" data-close>✕</button></div>
      <form id="an-form" novalidate><div class="form-grid">${formHTML(fields, { audience: 'All' })}</div>
      <div class="form-actions"><button class="btn btn-outline" type="button" data-close>Cancel</button><button class="btn btn-primary">Publish</button></div></form>`,
      m => m.querySelector('#an-form').addEventListener('submit', e => {
        e.preventDefault();
        const r = readForm(e.target, fields);
        if (!r.ok) return;
        store.add('announcements', Object.assign(r.data, { date: h.today(), author: user ? user.name : 'School Admin' }));
        closeModal(); toast('Announcement published', 'success'); done();
      }));
  }

  /* ---------- Notifications ---------- */
  function notificationsPage(root) {
    const list = store.all('notifications').slice().sort((a, b) => b.date.localeCompare(a.date));
    const unread = list.filter(n => !n.read).length;
    root.innerHTML = `
      ${crumbs('Notifications')}
      ${pageHead('Notifications', unread + ' unread', `<button class="btn btn-outline" id="nt-all">Mark all read</button><button class="btn btn-ghost" id="nt-clear">Clear read</button>`)}
      <div class="card">
        <div class="tabs"><button class="tab active" data-f="">All</button><button class="tab" data-f="unread">Unread</button></div>
        ${list.map(n => `<div class="nt-row list-item notif-item ${n.read ? '' : 'unread'}" data-unread="${!n.read}">
          <span class="dot" style="${n.read ? 'background:var(--border)' : ''}"></span>
          <div class="meta">${esc(n.text)}<div class="small muted">${esc(n.date)}</div></div>
          ${n.read ? '' : `<button class="btn btn-sm btn-outline" data-read="${n.id}">Mark read</button>`}</div>`).join('') ||
          emptyState('No notifications', 'You are all caught up.', '🔔')}
      </div>
      ${navRow('#/announcements', '#/settings')}`;

    root.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => {
      root.querySelectorAll('.tab').forEach(x => x.classList.toggle('active', x === t));
      root.querySelectorAll('.nt-row').forEach(r => r.style.display = (!t.dataset.f || r.dataset.unread === 'true') ? '' : 'none');
    }));
    root.querySelector('#nt-all').addEventListener('click', () => {
      store.all('notifications').forEach(n => store.update('notifications', n.id, { read: true }));
      toast('All notifications marked read', 'success'); notificationsPage(root);
    });
    root.querySelector('#nt-clear').addEventListener('click', () => {
      store.all('notifications').filter(n => n.read).forEach(n => store.remove('notifications', n.id));
      toast('Read notifications cleared', 'success'); notificationsPage(root);
    });
    root.querySelectorAll('[data-read]').forEach(b => b.addEventListener('click', () => {
      store.update('notifications', b.dataset.read, { read: true }); notificationsPage(root);
    }));
  }

  /* ---------- Settings ---------- */
  function settingsPage(root) {
    const school = store.get().school;
    const fields = [
      { name: 'name', label: 'School name', required: true },
      { name: 'year', label: 'Academic year', required: true },
      { name: 'currency', label: 'Currency', type: 'select', required: true, options: ['PKR', 'USD', 'GBP'].map(v => ({ value: v, label: v })) },
      { name: 'theme', label: 'Theme', type: 'select', required: true, options: [{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }] },
    ];
    root.innerHTML = `
      ${crumbs('Settings')}
      ${pageHead('Settings', 'School profile, appearance and data', '')}
      <div class="grid grid-2">
        <div class="card"><div class="card-head"><h3>School profile</h3></div>
          <form id="sc-form" novalidate><div class="form-grid">${formHTML(fields, school)}</div>
          <div class="form-actions"><button class="btn btn-primary">Save settings</button></div></form></div>
        <div class="card"><div class="card-head"><h3>Data</h3></div>
          <p class="small muted">Demo data is stored in this browser only. Reset to restore the sample school.</p>
          <div class="gap-row"><button class="btn btn-outline" id="sc-reset">Reset demo data</button></div>
          <hr style="border:0;border-top:1px solid var(--border);margin:1rem 0" />
          <h3>Notifications</h3>
          <label class="gap-row small"><input type="checkbox" checked style="width:auto"/> Fee reminders</label>
          <label class="gap-row small"><input type="checkbox" checked style="width:auto"/> Attendance alerts</label>
          <label class="gap-row small"><input type="checkbox" style="width:auto"/> Weekly summary email</label>
        </div>
      </div>
      ${navRow('#/notifications', '#/profile')}`;

    root.querySelector('#sc-form').addEventListener('submit', e => {
      e.preventDefault();
      const r = readForm(e.target, fields);
      if (!r.ok) return;
      store.get().school = Object.assign({}, store.get().school, r.data);
      store.save();
      document.documentElement.setAttribute('data-theme', r.data.theme);
      toast('Settings saved', 'success');
      const brand = document.querySelector('.sidebar .brand-name');
      if (brand) brand.textContent = r.data.name.split(' ')[0].toUpperCase();
    });
    root.querySelector('#sc-reset').addEventListener('click', () => confirmDialog('Reset all demo data? Your changes will be lost.', () => {
      store.reset(); toast('Demo data restored', 'success'); location.hash = '#/dashboard'; location.reload();
    }));
  }

  /* ---------- Profile ---------- */
  function profilePage(root) {
    const user = auth.currentUser();
    if (!user) { location.hash = '#/login'; return; }
    const fields = [
      { name: 'name', label: 'Full name', required: true },
      { name: 'email', label: 'Email', type: 'email', required: true },
      { name: 'password', label: 'New password (leave blank to keep)' },
    ];
    root.innerHTML = `
      ${crumbs('My profile')}
      ${pageHead('My profile', auth.ROLE_LABELS[user.role] || user.role, '')}
      <div class="grid grid-2">
        <div class="card" style="text-align:center">
          <span class="avatar" style="width:84px;height:84px;font-size:1.6rem;margin:0 auto">${h.initials(user.name)}</span>
          <h2 class="mt">${esc(user.name)}</h2>
          <span class="pill purple">${esc(auth.ROLE_LABELS[user.role] || user.role)}</span>
          <p class="small muted mt">${esc(user.email)}</p>
        </div>
        <div class="card"><div class="card-head"><h3>Edit details</h3></div>
          <form id="pf-form" novalidate><div class="form-grid">${formHTML(fields, { name: user.name, email: user.email })}</div>
          <div class="form-actions"><button class="btn btn-primary">Save profile</button></div></form></div>
      </div>
      ${navRow('#/settings', '#/dashboard')}`;

    root.querySelector('#pf-form').addEventListener('submit', e => {
      e.preventDefault();
      const r = readForm(e.target, fields);
      if (!r.ok) return;
      const patch = { name: r.data.name, email: r.data.email };
      if (r.data.password) {
        if (r.data.password.length < 6) { toast('Password must be at least 6 characters', 'danger'); return; }
        patch.password = r.data.password;
      }
      store.update('users', user.id, patch);
      toast('Profile updated', 'success');
      profilePage(root);
    });
  }

  window.EV = Object.assign(window.EV, {
    pages: Object.assign(window.EV.pages || {}, {
      misc: {
        library: libraryPage,
        transport: transportPage,
        parentPortal: parentPortalPage,
        reports: reportsPage,
        announcements: announcementsPage,
        notifications: notificationsPage,
        settings: settingsPage,
        profile: profilePage,
      },
    }),
  });
})();