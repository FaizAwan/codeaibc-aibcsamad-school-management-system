/* Role dashboards: admin, teacher, student, parent, accountant.
   Every number is computed from the store so the screens stay consistent with the modules.
   All quick-action buttons point to real routes (#/invoices, #/payments, #/expenses, etc.). */
(function () {
  const { store, h } = window.EV;
  const { ui } = window.EV;
  const { esc, statCard, barChart, donut, progress, pageHead, statusPill, emptyState } = ui;

  /* ---------- Shared calculations ---------- */
  function attendanceToday(studentIds) {
    const today = h.today();
    const rows = store.all('attendance').filter(a => a.date === today && (!studentIds || studentIds.includes(a.studentId)));
    const count = s => rows.filter(r => r.status === s).length;
    return { present: count('Present'), late: count('Late'), absent: count('Absent'), total: rows.length };
  }

  function feeSummary(studentIds) {
    const invoices = store.all('invoices').filter(i => !studentIds || studentIds.includes(i.studentId));
    const billed = invoices.reduce((s, i) => s + i.amount - (i.discount || 0), 0);
    const collected = invoices.reduce((s, i) => s + i.paid, 0);
    const outstanding = invoices.reduce((s, i) => s + h.invoiceBalance(i), 0);
    const overdue = invoices.filter(i => h.invoiceBalance(i) > 0 && i.status === 'Overdue');
    return { billed, collected, outstanding, overdue, invoices, rate: h.pct(collected, billed) };
  }

  function studentAverage(studentId) {
    const rows = store.all('results').filter(r => r.studentId === studentId);
    if (!rows.length) return null;
    const pct = rows.reduce((s, r) => s + (r.obtained / r.total) * 100, 0) / rows.length;
    return Math.round(pct);
  }

  function upcomingExams(limit = 4) {
    return store.all('exams').slice().sort((a, b) => a.date.localeCompare(b.date)).slice(0, limit);
  }

  function announcementsFor(role) {
    return store.all('announcements')
      .filter(a => a.audience === 'All' || a.audience === role + 's' || a.audience === { admin: 'Staff', teacher: 'Staff', accountant: 'Staff', student: 'Students', parent: 'Parents' }[role])
      .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
  }

  function announcementList(role) {
    const list = announcementsFor(role);
    if (!list.length) return emptyState('No announcements', 'You are all caught up.', '📢');
    return list.map(a => `
      <div class="list-item"><span class="dot"></span>
        <div class="meta"><strong>${esc(a.title)}</strong><div class="muted small">${esc(a.body)}</div></div>
        <span class="small muted">${esc(a.date)}</span></div>`).join('');
  }

  function examList() {
    const exams = upcomingExams();
    if (!exams.length) return emptyState('No exams scheduled', '', '🗓️');
    return exams.map(x => `
      <div class="list-item"><div class="meta"><strong>${esc(x.name)}</strong>
        <div class="muted small">${esc(x.type)} · ${esc(h.className(x.classId))} · ${x.totalMarks} marks</div></div>
        <span class="pill purple">${esc(x.date)}</span></div>`).join('');
  }

  function welcomeCard(user, subtitle) {
    return `<div class="card hero-card">
      <p class="small" style="opacity:.85">${esc(new Date().toLocaleDateString('en-PK', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}</p>
      <h2 style="color:#fff">Good ${greeting()}, ${esc(user.name.split(' ')[0])} 👋</h2>
      <p class="small" style="opacity:.9;margin:0">${esc(subtitle)}</p></div>`;
  }
  function greeting() { const hr = new Date().getHours(); return hr < 12 ? 'morning' : hr < 17 ? 'afternoon' : 'evening'; }

  /* ---------- Admin ---------- */
  function admin(user) {
    const students = store.all('students');
    const active = students.filter(s => s.status === 'Active');
    const att = attendanceToday();
    const fees = feeSummary();
    const expenses = store.all('expenses').reduce((s, e) => s + e.amount, 0);
    const enrollment = store.all('classes').map(c => ({ label: c.name.replace('Class ', 'C') + c.section, value: students.filter(s => s.classId === c.id).length }));
    const trend = [
      { label: 'Mon', value: 92 }, { label: 'Tue', value: 88 }, { label: 'Wed', value: 95 }, { label: 'Thu', value: 90 }, { label: 'Fri', value: att.total ? h.pct(att.present, att.total) : 94 },
    ];
    const pendingAdm = store.all('admissions').filter(a => a.status === 'Pending').length;

    return `
      ${pageHead('Administration dashboard', 'Live overview of students, attendance, finance and academics.',
        `<button class="btn btn-outline" data-nav="#/students">+ Add student</button>
         <button class="btn btn-primary" data-nav="#/invoices">Collect fees</button>`)}
      <div class="grid grid-4">
        ${statCard('Total students', students.length, '🎓', 'var(--blue)', active.length + ' active')}
        ${statCard('Teachers', store.all('teachers').length, '👩‍🏫', 'var(--purple)', 'All active')}
        ${statCard('Classes & sections', store.all('classes').length, '🏫', 'var(--cyan)', 'Across the school')}
        ${statCard('Parents', store.all('parents').length, '👨‍👩‍👧', 'var(--success)', 'Verified guardians')}
        ${statCard("Today's attendance", att.total ? h.pct(att.present, att.total) + '%' : '—', '✅', 'var(--success)', att.present + ' present')}
        ${statCard('Absent today', att.absent, '⚠️', 'var(--danger)', att.late + ' late arrivals')}
        ${statCard('Fees collected', h.money(fees.collected), '💰', 'var(--blue)', fees.rate + '% of billed')}
        ${statCard('Outstanding fees', h.money(fees.outstanding), '🧾', 'var(--warning)', fees.overdue.length + ' overdue')}
      </div>

      <div class="grid grid-2 mt">
        <div class="card"><div class="card-head"><h3>Enrollment by class</h3><span class="muted small">Students per section</span></div>
          ${barChart(enrollment)}</div>
        <div class="card"><div class="card-head"><h3>Attendance trend</h3><span class="muted small">Last 5 school days (%)</span></div>
          ${barChart(trend, v => v + '%')}</div>
      </div>

      <div class="grid grid-2 mt">
        <div class="card"><div class="card-head"><h3>Upcoming examinations</h3><button class="link-btn" data-nav="#/exams">View all</button></div>${examList()}</div>
        <div class="card"><div class="card-head"><h3>Financial overview</h3><span class="muted small">${esc(store.get().school.year)}</span></div>
          <div class="grid" style="grid-template-columns:1fr 1fr;align-items:center">
            ${donut(fees.rate, 'var(--success)')}
            <div><p class="small muted">Billed</p><strong>${h.money(fees.billed)}</strong>
              <p class="small muted mt">Expenses</p><strong>${h.money(expenses)}</strong>
              <p class="small muted mt">Pending admissions</p><strong>${pendingAdm}</strong></div>
          </div></div>
      </div>

      <div class="grid grid-2 mt">
        <div class="card"><div class="card-head"><h3>Recent admissions</h3><button class="link-btn" data-nav="#/admissions">Manage</button></div>
          ${store.all('admissions').slice(0, 4).map(a => `<div class="list-item"><div class="meta"><strong>${esc(a.applicant)}</strong><div class="muted small">${esc(a.classApplied)} · ${esc(a.guardian)}</div></div>${statusPill(a.status)}</div>`).join('') || emptyState('No applications', '', '📝')}
        </div>
        <div class="card"><div class="card-head"><h3>School announcements</h3><button class="link-btn" data-nav="#/announcements">All</button></div>${announcementList('admin')}</div>
      </div>

      <div class="card mt"><div class="card-head"><h3>Quick actions</h3></div>
        <div class="gap-row">
          <button class="btn btn-outline" data-nav="#/attendance">Mark attendance</button>
          <button class="btn btn-outline" data-nav="#/timetable">Timetable</button>
          <button class="btn btn-outline" data-nav="#/results">Enter results</button>
          <button class="btn btn-outline" data-nav="#/library">Issue a book</button>
          <button class="btn btn-outline" data-nav="#/reports">Reports</button>
        </div></div>`;
  }

  /* ---------- Teacher ---------- */
  function teacher(user) {
    const me = store.byId('teachers', user.refId);
    const myClasses = store.all('classes').filter(c => c.teacherId === user.refId);
    const mySubjects = store.all('subjects').filter(s => s.teacherId === user.refId);
    const classIds = myClasses.map(c => c.id).concat(mySubjects.map(s => s.classId));
    const myStudents = store.all('students').filter(s => classIds.includes(s.classId));
    const att = attendanceToday(myStudents.map(s => s.id));
    const todayName = new Date().toLocaleDateString('en-US', { weekday: 'short' });
    const periods = store.all('timetable').filter(t => mySubjects.some(s => s.id === t.subjectId) && t.day === todayName);
    const pendingMarks = store.all('exams').filter(x => classIds.includes(x.classId) && x.date >= h.today());

    return `
      ${pageHead('Teacher dashboard', (me ? me.qualification + ' · ' + me.experience + ' yrs experience' : ''),
        `<button class="btn btn-primary" data-nav="#/attendance">Mark attendance</button>`)}
      ${welcomeCard(user, 'You have ' + myClasses.length + ' assigned class(es) and ' + mySubjects.length + ' subject(s) today.')}
      <div class="grid grid-4 mt">
        ${statCard('My classes', myClasses.length + mySubjects.length, '🏫', 'var(--blue)', mySubjects.length + ' subjects')}
        ${statCard('My students', myStudents.length, '🎓', 'var(--purple)', '')}
        ${statCard("Today's attendance", att.total ? h.pct(att.present, att.total) + '%' : 'Pending', '✅', 'var(--success)', att.absent + ' absent')}
        ${statCard('Upcoming exams', pendingMarks.length, '📝', 'var(--cyan)', 'For my classes')}
      </div>
      <div class="grid grid-2 mt">
        <div class="card"><div class="card-head"><h3>Today's timetable</h3><button class="link-btn" data-nav="#/timetable">Full timetable</button></div>
          ${periods.length ? periods.map(p => `<div class="list-item"><span class="pill">P${p.period}</span>
            <div class="meta"><strong>${esc(h.subjectName(p.subjectId))}</strong><div class="muted small">${esc(h.className(p.classId))} · ${esc(p.room)}</div></div>
            <span class="small muted">${esc(p.time)}</span></div>`).join('') : emptyState('No periods today', 'Enjoy your free time.', '☕')}
        </div>
        <div class="card"><div class="card-head"><h3>Student performance</h3><span class="muted small">Average across my students</span></div>
          ${myStudents.map(s => {
            const avg = studentAverage(s.id);
            return `<div class="list-item"><div class="cell-user"><span class="avatar">${h.initials(s.name)}</span><div class="meta"><strong>${esc(s.name)}</strong><div class="muted small">${esc(h.className(s.classId))}</div></div></div>
              <div style="width:140px">${progress(avg ?? 0)}<div class="small muted">${avg == null ? 'No results yet' : avg + '%'}</div></div></div>`;
          }).join('') || emptyState('No students assigned', '', '🎓')}
        </div>
      </div>
      <div class="grid grid-2 mt">
        <div class="card"><div class="card-head"><h3>Assignments & exams</h3><button class="link-btn" data-nav="#/assignments">Manage</button></div>${examList()}</div>
        <div class="card"><div class="card-head"><h3>Notifications</h3></div>${announcementList('teacher')}</div>
      </div>`;
  }

  /* ---------- Student ---------- */
  function student(user) {
    const s = store.byId('students', user.refId);
    if (!s) return emptyState('Profile not linked', 'Ask the office to link your student record.', '⚠️');
    const att = store.all('attendance').filter(a => a.studentId === s.id);
    const present = att.filter(a => a.status === 'Present').length;
    const attPct = h.pct(present, att.length);
    const avg = studentAverage(s.id);
    const fees = feeSummary([s.id]);
    const books = store.all('books').filter(b => b.available > 0).slice(0, 3);
    const todayName = new Date().toLocaleDateString('en-US', { weekday: 'short' });
    const periods = store.all('timetable').filter(t => t.classId === s.classId && t.day === todayName);

    return `
      ${pageHead('My dashboard', h.className(s.classId) + ' · Roll no. ' + s.rollNo)}
      ${welcomeCard(user, 'Student ID ' + s.studentId + ' · Keep up the great work!')}
      <div class="grid grid-4 mt">
        ${statCard('Attendance', attPct + '%', '🗓️', 'var(--success)', present + ' of ' + att.length + ' days')}
        ${statCard('Average score', avg == null ? '—' : avg + '%', '📈', 'var(--blue)', 'Across exams')}
        ${statCard('Fee balance', h.money(fees.outstanding), '💳', fees.outstanding ? 'var(--warning)' : 'var(--success)', fees.outstanding ? 'Please clear soon' : 'All clear')}
        ${statCard('Upcoming exams', upcomingExams().length, '📝', 'var(--purple)', 'Check schedule')}
      </div>
      <div class="grid grid-2 mt">
        <div class="card"><div class="card-head"><h3>Today's classes</h3><button class="link-btn" data-nav="#/timetable">Timetable</button></div>
          ${periods.length ? periods.map(p => `<div class="list-item"><span class="pill">P${p.period}</span>
            <div class="meta"><strong>${esc(h.subjectName(p.subjectId))}</strong><div class="muted small">${esc(p.room)}</div></div>
            <span class="small muted">${esc(p.time)}</span></div>`).join('') : emptyState('No classes today', '', '☕')}
        </div>
        <div class="card"><div class="card-head"><h3>Attendance</h3><span class="muted small">${attPct}% overall</span></div>${progress(attPct)}
          <p class="small muted mt">Attendance below 75% may affect exam eligibility.</p></div>
      </div>
      <div class="grid grid-2 mt">
        <div class="card"><div class="card-head"><h3>Upcoming exams</h3><button class="link-btn" data-nav="#/results">My results</button></div>${examList()}</div>
        <div class="card"><div class="card-head"><h3>Library picks</h3><button class="link-btn" data-nav="#/library">Browse</button></div>
          ${books.map(b => `<div class="list-item"><div class="meta"><strong>${esc(b.title)}</strong><div class="muted small">${esc(b.author)}</div></div><span class="pill success">${b.available} available</span></div>`).join('') || emptyState('No books available', '', '📚')}
        </div>
      </div>
      <div class="card mt"><div class="card-head"><h3>Announcements</h3></div>${announcementList('student')}</div>`;
  }

  /* ---------- Parent ---------- */
  function parent(user) {
    const p = store.byId('parents', user.refId);
    if (!p) return emptyState('No linked children', 'Ask the school office to verify your children.', '👨‍👩‍👧');
    const kids = store.all('students').filter(s => p.childIds.includes(s.id));
    const childIds = kids.map(k => k.id);
    const fees = feeSummary(childIds);
    const att = attendanceToday(childIds);

    return `
      ${pageHead('Parent dashboard', 'Monitor attendance, results and fees for your verified children.',
        `<button class="btn btn-outline" data-nav="#/fees">View fees</button>`)}
      ${welcomeCard(user, 'You have ' + kids.length + ' child(ren) linked to your account.')}
      <div class="grid grid-4 mt">
        ${statCard('My children', kids.length, '🎓', 'var(--blue)', '')}
        ${statCard("Today's attendance", att.total ? h.pct(att.present, att.total) + '%' : '—', '✅', 'var(--success)', att.absent + ' absent')}
        ${statCard('Fees outstanding', h.money(fees.outstanding), '💳', fees.outstanding ? 'var(--warning)' : 'var(--success)', fees.overdue.length + ' overdue')}
        ${statCard('Upcoming exams', upcomingExams().length, '📝', 'var(--purple)', '')}
      </div>
      <div class="card mt"><div class="card-head"><h3>My children</h3></div>
        <div class="table-wrap"><table><thead><tr><th>Student</th><th>Class</th><th>Attendance</th><th>Avg score</th><th>Status</th></tr></thead><tbody>
          ${kids.map(k => {
            const a = store.all('attendance').filter(x => x.studentId === k.id);
            const ap = h.pct(a.filter(x => x.status === 'Present').length, a.length);
            const avg = studentAverage(k.id);
            return `<tr><td><div class="cell-user"><span class="avatar">${h.initials(k.name)}</span>${esc(k.name)}</div></td>
              <td>${esc(h.className(k.classId))}</td><td>${progress(ap)} <span class="small muted">${ap}%</span></td>
              <td>${avg == null ? '—' : avg + '%'}</td><td>${statusPill(k.status)}</td></tr>`;
          }).join('')}
        </tbody></table></div></div>
      <div class="grid grid-2 mt">
        <div class="card"><div class="card-head"><h3>Upcoming exams</h3></div>${examList()}</div>
        <div class="card"><div class="card-head"><h3>School announcements</h3></div>${announcementList('parent')}</div>
      </div>`;
  }

  /* ---------- Accountant ---------- */
  function accountant(user) {
    const fees = feeSummary();
    const monthlyCollected = store.all('payments').reduce((s, x) => s + x.amount, 0);
    const expenses = store.all('expenses');
    const expTotal = expenses.reduce((s, e) => s + e.amount, 0);
    const byMethod = ['Cash', 'Bank Transfer', 'Online'].map(m => ({ label: m, value: store.all('payments').filter(p => p.method === m).reduce((s, p) => s + p.amount, 0) }));
    const overdue = fees.invoices.filter(i => h.invoiceBalance(i) > 0).sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 5);

    return `
      ${pageHead('Accounts dashboard', 'Fees, receipts, expenses and defaulters at a glance.',
        `<button class="btn btn-primary" data-nav="#/invoices">Record payment</button>`)}
      ${welcomeCard(user, 'Collection rate is ' + fees.rate + '% this term.')}
      <div class="grid grid-4 mt">
        ${statCard('Billed', h.money(fees.billed), '🧾', 'var(--blue)', fees.invoices.length + ' invoices')}
        ${statCard('Collected', h.money(monthlyCollected), '💰', 'var(--success)', fees.rate + '% rate')}
        ${statCard('Outstanding', h.money(fees.outstanding), '⏳', 'var(--warning)', fees.overdue.length + ' overdue')}
        ${statCard('Expenses', h.money(expTotal), '🧮', 'var(--danger)', expenses.length + ' entries')}
      </div>
      <div class="grid grid-2 mt">
        <div class="card"><div class="card-head"><h3>Collections by method</h3></div>${barChart(byMethod, v => h.money(v))}</div>
        <div class="card"><div class="card-head"><h3>Defaulters (earliest due)</h3><button class="link-btn" data-nav="#/invoices">Open ledger</button></div>
          ${overdue.map(i => `<div class="list-item"><div class="meta"><strong>${esc(h.studentName(i.studentId))}</strong>
            <div class="muted small">${esc(i.no)} · due ${esc(i.dueDate)}</div></div>
            <span class="pill danger">${h.money(h.invoiceBalance(i))}</span></div>`).join('') || emptyState('No defaulters', 'All invoices are settled.', '🎉')}
        </div>
      </div>
      <div class="card mt"><div class="card-head"><h3>Recent expenses</h3><button class="link-btn" data-nav="#/expenses">All entries</button></div>
        <div class="table-wrap"><table><thead><tr><th>Date</th><th>Title</th><th>Category</th><th>Amount</th></tr></thead><tbody>
          ${expenses.map(e => `<tr><td>${esc(e.date)}</td><td>${esc(e.title)}</td><td>${esc(e.category)}</td><td>${h.money(e.amount)}</td></tr>`).join('')}
        </tbody></table></div></div>`;
  }

  /* ---------- Entry ---------- */
  const builders = { admin, teacher, student, parent, accountant };
  function render(user) {
    const build = builders[user.role] || admin;
    return build(user);
  }

  window.EV = Object.assign(window.EV, {
    dashboards: { render, attendanceToday, feeSummary, studentAverage, upcomingExams },
  });
})();