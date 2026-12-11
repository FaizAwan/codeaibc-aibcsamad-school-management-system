/* Students, teachers, classes & sections, parents, admissions. Exposes window.EV.pages.students. */
(function () {
  const { store, h, ui, auth } = window.EV;
  const { esc, pageHead, statusPill, emptyState, formHTML, readForm, openModal, closeModal, confirmDialog, downloadCSV, toast } = ui;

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
  /* Simple filter/sort helper for tables: rows are matched by text, and filter selects by data attribute. */
  function bindFilter(root, inputId, rowSel) {
    const box = root.querySelector('#' + inputId);
    if (!box) return;
    box.addEventListener('input', () => {
      const q = box.value.trim().toLowerCase();
      root.querySelectorAll(rowSel).forEach(r => { r.style.display = r.textContent.toLowerCase().includes(q) ? '' : 'none'; });
    });
  }

  /* ---------- Students ---------- */
  function studentsList(root, params) {
    const classFilter = params.get('class') || '';
    const list = store.all('students').filter(s => !classFilter || s.classId === classFilter);
    root.innerHTML = `
      ${crumbs('Students')}
      ${pageHead('Students', list.length + ' students enrolled', `
        <button class="btn btn-outline" id="st-export">Export CSV</button>
        <button class="btn btn-primary" id="st-add">+ Add student</button>`)}
      <div class="card">
        <div class="gap-row mb">
          ${filterBox('st-search', 'Search name, roll no. or ID…')}
          <select id="st-class" style="max-width:220px"><option value="">All classes</option>
            ${store.all('classes').map(c => `<option value="${c.id}" ${c.id === classFilter ? 'selected' : ''}>${esc(h.className(c.id))}</option>`).join('')}
          </select>
          <select id="st-status" style="max-width:160px"><option value="">Any status</option><option>Active</option><option>Suspended</option></select>
        </div>
        <div class="table-wrap"><table><thead><tr><th>Student</th><th>ID</th><th>Class</th><th>Roll</th><th>Guardian</th><th>Phone</th><th>Status</th><th></th></tr></thead>
          <tbody id="st-body">
            ${list.map(s => `<tr class="st-row" data-status="${esc(s.status)}">
              <td><div class="cell-user"><span class="avatar">${h.initials(s.name)}</span><a href="#/students/${s.id}"><strong>${esc(s.name)}</strong></a></div></td>
              <td>${esc(s.studentId)}</td><td>${esc(h.className(s.classId))}</td><td>${s.rollNo}</td>
              <td>${esc(s.guardian)}</td><td>${esc(s.phone)}</td><td>${statusPill(s.status)}</td>
              <td class="gap-row"><button class="btn btn-sm btn-outline" data-view="${s.id}">View</button>
                <button class="btn btn-sm btn-outline" data-edit="${s.id}">Edit</button>
                <button class="btn btn-sm btn-danger" data-del="${s.id}">Delete</button></td></tr>`).join('') ||
              `<tr><td colspan="8">${emptyState('No students found', 'Try a different filter or add a new student.', '🎓')}</td></tr>`}
          </tbody></table></div>
      </div>
      ${navRow('#/dashboard', '#/teachers')}`;

    bindFilter(root, 'st-search', '.st-row');
    root.querySelector('#st-class').addEventListener('change', e => { location.hash = '#/students' + (e.target.value ? '?class=' + e.target.value : ''); });
    root.querySelector('#st-status').addEventListener('change', e => {
      const v = e.target.value;
      root.querySelectorAll('.st-row').forEach(r => r.style.display = (!v || r.dataset.status === v) ? '' : 'none');
    });
    root.querySelector('#st-add').addEventListener('click', () => studentForm(null, () => studentsList(root, params)));
    root.querySelector('#st-export').addEventListener('click', () => downloadCSV('students.csv', [
      ['Name', 'Student ID', 'Class', 'Roll', 'Guardian', 'Phone', 'Status'],
      ...list.map(s => [s.name, s.studentId, h.className(s.classId), s.rollNo, s.guardian, s.phone, s.status]),
    ]));
    root.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => { location.hash = '#/students/' + b.dataset.view; }));
    root.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => studentForm(store.byId('students', b.dataset.edit), () => studentsList(root, params))));
    root.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => confirmDialog('Delete this student record?', () => {
      store.remove('students', b.dataset.del); toast('Student deleted', 'success'); studentsList(root, params);
    })));
  }

  function studentForm(existing, done) {
    const classOpts = store.all('classes').map(c => ({ value: c.id, label: h.className(c.id) }));
    const fields = [
      { name: 'name', label: 'Full name', required: true },
      { name: 'classId', label: 'Class', type: 'select', options: classOpts, required: true },
      { name: 'gender', label: 'Gender', type: 'select', options: ['Male', 'Female'].map(v => ({ value: v, label: v })) },
      { name: 'dob', label: 'Date of birth', type: 'date' },
      { name: 'guardian', label: 'Guardian name', required: true },
      { name: 'phone', label: 'Phone', required: true },
      { name: 'address', label: 'Address', full: true },
      { name: 'status', label: 'Status', type: 'select', options: ['Active', 'Suspended'].map(v => ({ value: v, label: v })) },
    ];
    openModal(`
      <div class="modal-head"><h3>${existing ? 'Edit student' : 'Add student'}</h3><button class="icon-btn" data-close>✕</button></div>
      <form id="st-form" novalidate><div class="form-grid">${formHTML(fields, existing || { status: 'Active' })}</div>
        <div class="form-actions"><button class="btn btn-outline" type="button" data-close>Cancel</button><button class="btn btn-primary" type="submit">Save</button></div></form>`,
      m => m.querySelector('#st-form').addEventListener('submit', e => {
        e.preventDefault();
        const r = readForm(e.target, fields);
        if (!r.ok) return;
        if (existing) store.update('students', existing.id, r.data);
        else store.add('students', Object.assign(r.data, {
          rollNo: store.nextRoll(r.data.classId), studentId: store.nextStudentId(), parentId: null,
        }));
        closeModal(); toast(existing ? 'Student updated' : 'Student added', 'success'); done();
      }));
  }

  function studentProfile(root, id) {
    const s = store.byId('students', id);
    if (!s) { root.innerHTML = emptyState('Student not found', 'It may have been deleted.', '🔍') + navRow('#/students', null); return; }
    const att = store.all('attendance').filter(a => a.studentId === s.id);
    const ap = h.pct(att.filter(a => a.status === 'Present').length, att.length);
    const avg = window.EV.dashboards.studentAverage(s.id);
    const fees = store.all('invoices').filter(i => i.studentId === s.id);
    const results = store.all('results').filter(r => r.studentId === s.id);
    root.innerHTML = `
      ${crumbs('Students › ' + s.name)}
      ${pageHead(s.name, h.className(s.classId) + ' · Roll ' + s.rollNo + ' · ' + s.studentId)}
      <div class="grid grid-4">
        <div class="card stat"><span class="label">Attendance</span><span class="value">${ap}%</span></div>
        <div class="card stat"><span class="label">Average score</span><span class="value">${avg == null ? '—' : avg + '%'}</span></div>
        <div class="card stat"><span class="label">Fee balance</span><span class="value">${h.money(fees.reduce((x, i) => x + h.invoiceBalance(i), 0))}</span></div>
        <div class="card stat"><span class="label">Status</span><span class="value">${statusPill(s.status)}</span></div>
      </div>
      <div class="grid grid-2 mt">
        <div class="card"><div class="card-head"><h3>Personal details</h3><button class="btn btn-sm btn-outline" id="sp-edit">Edit</button></div>
          <p><strong>Date of birth:</strong> ${esc(s.dob || '—')}</p><p><strong>Gender:</strong> ${esc(s.gender || '—')}</p>
          <p><strong>Guardian:</strong> ${esc(s.guardian)}</p><p><strong>Phone:</strong> ${esc(s.phone)}</p><p><strong>Address:</strong> ${esc(s.address || '—')}</p></div>
        <div class="card"><div class="card-head"><h3>Results</h3><button class="link-btn" data-nav="#/results">All results</button></div>
          ${results.map(r => `<div class="list-item"><div class="meta"><strong>${esc(h.subjectName(r.subjectId))}</strong></div><span class="pill">${r.obtained}/${r.total}</span></div>`).join('') || emptyState('No results yet', '', '📝')}</div>
      </div>
      ${navRow('#/students', '#/fees')}`;
    root.querySelector('#sp-edit').addEventListener('click', () => studentForm(s, () => studentProfile(root, id)));
  }

  /* ---------- Teachers ---------- */
  function teachersList(root) {
    const list = store.all('teachers');
    root.innerHTML = `
      ${crumbs('Teachers')}
      ${pageHead('Teachers', list.length + ' teaching staff', `<button class="btn btn-primary" id="t-add">+ Add teacher</button>`)}
      <div class="card">
        <div class="gap-row mb">${filterBox('t-search', 'Search teachers…')}</div>
        <div class="table-wrap"><table><thead><tr><th>Teacher</th><th>Emp. ID</th><th>Qualification</th><th>Experience</th><th>Classes</th><th>Status</th><th></th></tr></thead>
          <tbody>${list.map(t => {
            const classes = store.all('classes').filter(c => c.teacherId === t.id).length;
            return `<tr class="t-row"><td><div class="cell-user"><span class="avatar">${h.initials(t.name)}</span><div><strong>${esc(t.name)}</strong><div class="small muted">${esc(t.email)}</div></div></div></td>
              <td>${esc(t.empId)}</td><td>${esc(t.qualification)}</td><td>${t.experience} yrs</td><td>${classes}</td><td>${statusPill(t.status)}</td>
              <td class="gap-row"><button class="btn btn-sm btn-outline" data-edit="${t.id}">Edit</button><button class="btn btn-sm btn-danger" data-del="${t.id}">Delete</button></td></tr>`;
          }).join('') || `<tr><td colspan="7">${emptyState('No teachers yet', '', '👩‍🏫')}</td></tr>`}</tbody></table></div>
      </div>
      ${navRow('#/students', '#/classes')}`;
    bindFilter(root, 't-search', '.t-row');
    root.querySelector('#t-add').addEventListener('click', () => teacherForm(null, () => teachersList(root)));
    root.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => teacherForm(store.byId('teachers', b.dataset.edit), () => teachersList(root))));
    root.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => confirmDialog('Remove this teacher?', () => {
      store.remove('teachers', b.dataset.del); toast('Teacher removed', 'success'); teachersList(root);
    })));
  }

  function teacherForm(existing, done) {
    const fields = [
      { name: 'name', label: 'Full name', required: true },
      { name: 'empId', label: 'Employee ID', required: true },
      { name: 'email', label: 'Email', type: 'email', required: true },
      { name: 'phone', label: 'Phone', required: true },
      { name: 'qualification', label: 'Qualification', required: true },
      { name: 'experience', label: 'Experience (years)', type: 'number', min: 0 },
      { name: 'salary', label: 'Monthly salary (PKR)', type: 'number', min: 0 },
      { name: 'status', label: 'Status', type: 'select', options: ['Active', 'On leave', 'Inactive'].map(v => ({ value: v, label: v })) },
    ];
    openModal(`
      <div class="modal-head"><h3>${existing ? 'Edit teacher' : 'Add teacher'}</h3><button class="icon-btn" data-close>✕</button></div>
      <form id="t-form" novalidate><div class="form-grid">${formHTML(fields, existing || { status: 'Active' })}</div>
        <div class="form-actions"><button class="btn btn-outline" type="button" data-close>Cancel</button><button class="btn btn-primary" type="submit">Save</button></div></form>`,
      m => m.querySelector('#t-form').addEventListener('submit', e => {
        e.preventDefault();
        const r = readForm(e.target, fields);
        if (!r.ok) return;
        if (existing) store.update('teachers', existing.id, r.data); else store.add('teachers', r.data);
        closeModal(); toast('Teacher saved', 'success'); done();
      }));
  }

  /* ---------- Classes & sections ---------- */
  function classesPage(root) {
    const classes = store.all('classes');
    root.innerHTML = `
      ${crumbs('Classes & sections')}
      ${pageHead('Classes & sections', classes.length + ' sections across the school', `<button class="btn btn-primary" id="cl-add">+ New section</button>`)}
      <div class="grid grid-4">${classes.map(c => {
        const count = store.all('students').filter(s => s.classId === c.id).length;
        const teacher = h.teacherName(c.teacherId);
        return `<div class="card"><div class="card-head"><h3>${esc(c.name)} – ${esc(c.section)}</h3><span class="pill">${count}/${c.capacity}</span></div>
          <p class="small muted">Class teacher: ${esc(teacher)}</p>
          <div class="progress mt"><span style="width:${h.pct(count, c.capacity)}%"></span></div>
          <div class="gap-row mt"><button class="btn btn-sm btn-outline" data-list="${c.id}">View students</button>
          <button class="btn btn-sm btn-outline" data-edit="${c.id}">Edit</button></div></div>`;
      }).join('') || emptyState('No classes yet', '', '🏫')}</div>
      ${navRow('#/teachers', '#/parents')}`;
    root.querySelector('#cl-add').addEventListener('click', () => classForm(null, () => classesPage(root)));
    root.querySelectorAll('[data-list]').forEach(b => b.addEventListener('click', () => { location.hash = '#/students?class=' + b.dataset.list; }));
    root.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => classForm(store.byId('classes', b.dataset.edit), () => classesPage(root))));
  }

  function classForm(existing, done) {
    const fields = [
      { name: 'name', label: 'Class name', required: true },
      { name: 'section', label: 'Section', required: true },
      { name: 'teacherId', label: 'Class teacher', type: 'select', options: store.all('teachers').map(t => ({ value: t.id, label: t.name })) },
      { name: 'capacity', label: 'Capacity', type: 'number', min: 1 },
    ];
    openModal(`
      <div class="modal-head"><h3>${existing ? 'Edit section' : 'New section'}</h3><button class="icon-btn" data-close>✕</button></div>
      <form id="cl-form" novalidate><div class="form-grid">${formHTML(fields, existing || { capacity: 30 })}</div>
        <div class="form-actions"><button class="btn btn-outline" type="button" data-close>Cancel</button><button class="btn btn-primary" type="submit">Save</button></div></form>`,
      m => m.querySelector('#cl-form').addEventListener('submit', e => {
        e.preventDefault();
        const r = readForm(e.target, fields);
        if (!r.ok) return;
        if (existing) store.update('classes', existing.id, r.data); else store.add('classes', r.data);
        closeModal(); toast('Class saved', 'success'); done();
      }));
  }

  /* ---------- Parents ---------- */
  function parentsPage(root) {
    const parents = store.all('parents');
    root.innerHTML = `
      ${crumbs('Parents')}
      ${pageHead('Parents & guardians', 'Verified guardians linked to their children', '')}
      <div class="card"><div class="gap-row mb">${filterBox('p-search', 'Search parents…')}</div>
        <div class="table-wrap"><table><thead><tr><th>Guardian</th><th>Email</th><th>Phone</th><th>Children</th><th></th></tr></thead>
          <tbody>${parents.map(p => `<tr class="p-row"><td><strong>${esc(p.name)}</strong></td><td>${esc(p.email)}</td><td>${esc(p.phone)}</td>
            <td>${p.childIds.map(id => esc(h.studentName(id))).join(', ') || '—'}</td>
            <td><button class="btn btn-sm btn-outline" data-nav="#/parent-portal">Portal view</button></td></tr>`).join('') ||
            `<tr><td colspan="5">${emptyState('No parents yet', '', '👨‍👩‍👧')}</td></tr>`}</tbody></table></div></div>
      ${navRow('#/classes', '#/admissions')}`;
    bindFilter(root, 'p-search', '.p-row');
  }

  /* ---------- Admissions ---------- */
  function admissionsPage(root) {
    const list = store.all('admissions');
    root.innerHTML = `
      ${crumbs('Admissions')}
      ${pageHead('Admissions', list.filter(a => a.status === 'Pending').length + ' pending applications', `<button class="btn btn-primary" id="ad-add">+ New application</button>`)}
      <div class="card"><div class="table-wrap"><table><thead><tr><th>Applicant</th><th>Class applied</th><th>Guardian</th><th>Phone</th><th>Date</th><th>Status</th><th></th></tr></thead>
        <tbody>${list.map(a => `<tr><td><strong>${esc(a.applicant)}</strong></td><td>${esc(a.classApplied)}</td><td>${esc(a.guardian)}</td><td>${esc(a.phone)}</td><td>${esc(a.date)}</td><td>${statusPill(a.status)}</td>
          <td class="gap-row">
            ${a.status === 'Pending' ? `<button class="btn btn-sm btn-success" data-approve="${a.id}">Approve</button><button class="btn btn-sm btn-danger" data-reject="${a.id}">Reject</button>` : ''}
          </td></tr>`).join('') || `<tr><td colspan="7">${emptyState('No applications', '', '📝')}</td></tr>`}</tbody></table></div></div>
      ${navRow('#/parents', '#/attendance')}`;
    root.querySelector('#ad-add').addEventListener('click', () => admissionForm(() => admissionsPage(root)));
    root.querySelectorAll('[data-approve]').forEach(b => b.addEventListener('click', () => {
      store.update('admissions', b.dataset.approve, { status: 'Approved' }); toast('Application approved', 'success'); admissionsPage(root);
    }));
    root.querySelectorAll('[data-reject]').forEach(b => b.addEventListener('click', () => {
      store.update('admissions', b.dataset.reject, { status: 'Rejected' }); toast('Application rejected', 'warning'); admissionsPage(root);
    }));
  }

  function admissionForm(done) {
    const fields = [
      { name: 'applicant', label: 'Applicant name', required: true },
      { name: 'classApplied', label: 'Class applied for', required: true },
      { name: 'guardian', label: 'Guardian name', required: true },
      { name: 'phone', label: 'Phone', required: true },
    ];
    openModal(`
      <div class="modal-head"><h3>New application</h3><button class="icon-btn" data-close>✕</button></div>
      <form id="ad-form" novalidate><div class="form-grid">${formHTML(fields)}</div>
        <div class="form-actions"><button class="btn btn-outline" type="button" data-close>Cancel</button><button class="btn btn-primary" type="submit">Submit</button></div></form>`,
      m => m.querySelector('#ad-form').addEventListener('submit', e => {
        e.preventDefault();
        const r = readForm(e.target, fields);
        if (!r.ok) return;
        store.add('admissions', Object.assign(r.data, { status: 'Pending', date: h.today() }));
        closeModal(); toast('Application submitted', 'success'); done();
      }));
  }

  window.EV = Object.assign(window.EV, {
    pages: Object.assign(window.EV.pages || {}, {
      students: { list: studentsList, profile: studentProfile },
      teachers: { list: teachersList },
      classes: { list: classesPage },
      parents: { list: parentsPage },
      admissions: { list: admissionsPage },
    }),
  });
})();