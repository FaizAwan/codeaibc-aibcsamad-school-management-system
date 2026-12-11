/* Academics: attendance, timetable, assignments, exams and results. Exposes window.EV.pages.academics. */
(function () {
  const { store, h, ui } = window.EV;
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
  function classOptions() { return store.all('classes').map(c => ({ value: c.id, label: h.className(c.id) })); }
  function subjectOptions(classId) {
    return store.all('subjects').filter(s => !classId || s.classId === classId).map(s => ({ value: s.id, label: s.name + ' (' + h.className(s.classId) + ')' }));
  }

  /* ---------- Attendance ---------- */
  function attendancePage(root, params) {
    const classId = params.get('class') || (store.all('classes')[0] || {}).id || '';
    const date = params.get('date') || h.today();
    const students = store.all('students').filter(s => s.classId === classId);
    const rowFor = sid => store.all('attendance').find(a => a.studentId === sid && a.date === date);
    root.innerHTML = `
      ${crumbs('Attendance')}
      ${pageHead('Attendance', 'Mark daily attendance per class', '')}
      <div class="card">
        <div class="gap-row mb">
          <select id="at-class" style="max-width:240px">${classOptions().map(o => `<option value="${o.value}" ${o.value === classId ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>
          <input type="date" id="at-date" value="${esc(date)}" style="max-width:180px" />
          <div class="right gap-row">
            <button class="btn btn-outline btn-sm" id="at-all-present">Mark all present</button>
            <button class="btn btn-primary btn-sm" id="at-save">Save attendance</button>
          </div>
        </div>
        <div class="table-wrap"><table><thead><tr><th>Student</th><th>Roll</th><th>Status</th><th>Summary (all time)</th></tr></thead>
          <tbody>${students.map(s => {
            const cur = (rowFor(s.id) || {}).status || 'Present';
            const all = store.all('attendance').filter(a => a.studentId === s.id);
            const pct = h.pct(all.filter(a => a.status === 'Present').length, all.length);
            return `<tr><td><div class="cell-user"><span class="avatar">${h.initials(s.name)}</span>${esc(s.name)}</div></td><td>${s.rollNo}</td>
              <td><div class="gap-row" role="radiogroup" aria-label="Attendance for ${esc(s.name)}">
                ${['Present', 'Late', 'Absent'].map(v => `<label class="pill ${cur === v ? 'success' : ''}" style="cursor:pointer">
                  <input type="radio" name="att-${s.id}" value="${v}" ${cur === v ? 'checked' : ''} style="width:auto"/> ${v}</label>`).join('')}
              </div></td><td>${pct}% present</td></tr>`;
          }).join('') || `<tr><td colspan="4">${emptyState('No students in this class', 'Pick another class.', '🗓️')}</td></tr>`}</tbody></table></div>
      </div>
      ${navRow('#/dashboard', '#/timetable')}`;

    root.querySelector('#at-class').addEventListener('change', e => { location.hash = '#/attendance?class=' + e.target.value + '&date=' + date; });
    root.querySelector('#at-date').addEventListener('change', e => { location.hash = '#/attendance?class=' + classId + '&date=' + e.target.value; });
    root.querySelector('#at-all-present').addEventListener('click', () => {
      root.querySelectorAll('input[type=radio][value=Present]').forEach(r => r.checked = true);
    });
    root.querySelector('#at-save').addEventListener('click', () => {
      students.forEach(s => {
        const checked = root.querySelector(`input[name="att-${s.id}"]:checked`);
        const status = checked ? checked.value : 'Present';
        const existing = rowFor(s.id);
        if (existing) store.update('attendance', existing.id, { status });
        else store.add('attendance', { studentId: s.id, date, status, subjectId: null });
      });
      toast('Attendance saved for ' + date, 'success');
      attendancePage(root, params);
    });
  }

  /* ---------- Timetable ---------- */
  function timetablePage(root, params) {
    const classId = params.get('class') || (store.all('classes')[0] || {}).id || '';
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
    const rows = store.all('timetable').filter(t => t.classId === classId);
    const periods = [...new Set(rows.map(r => r.period))].sort((a, b) => a - b);
    root.innerHTML = `
      ${crumbs('Timetable')}
      ${pageHead('Timetable & scheduling', 'Weekly periods by class', `<button class="btn btn-primary" id="tt-add">+ Add period</button>`)}
      <div class="card">
        <div class="gap-row mb"><select id="tt-class" style="max-width:240px">${classOptions().map(o => `<option value="${o.value}" ${o.value === classId ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>
          <button class="btn btn-outline btn-sm right" id="tt-print">Print</button></div>
        <div class="table-wrap"><table><thead><tr><th>Period</th>${days.map(d => `<th>${d}</th>`).join('')}</tr></thead>
          <tbody>${periods.map(p => `<tr><td><strong>P${p}</strong><div class="small muted">${esc((rows.find(r => r.period === p) || {}).time || '')}</div></td>
            ${days.map(d => {
              const cell = rows.find(r => r.period === p && r.day === d);
              return `<td>${cell ? `<div><strong>${esc(h.subjectName(cell.subjectId))}</strong><div class="small muted">${esc(cell.room)} · <a href="#" data-del="${cell.id}">remove</a></div></div>` : '<span class="muted">—</span>'}</td>`;
            }).join('')}</tr>`).join('') || `<tr><td colspan="6">${emptyState('No periods yet', 'Add a period to start the timetable.', '🗓️')}</td></tr>`}</tbody></table></div>
      </div>
      ${navRow('#/attendance', '#/assignments')}`;

    root.querySelector('#tt-class').addEventListener('change', e => { location.hash = '#/timetable?class=' + e.target.value; });
    root.querySelector('#tt-print').addEventListener('click', () => window.print());
    root.querySelector('#tt-add').addEventListener('click', () => {
      const fields = [
        { name: 'day', label: 'Day', type: 'select', options: days.map(d => ({ value: d, label: d })), required: true },
        { name: 'period', label: 'Period number', type: 'number', min: 1, required: true },
        { name: 'time', label: 'Time (e.g. 08:00–08:45)', required: true },
        { name: 'subjectId', label: 'Subject', type: 'select', options: subjectOptions(classId), required: true },
        { name: 'room', label: 'Room', required: true },
      ];
      openModal(`<div class="modal-head"><h3>Add period</h3><button class="icon-btn" data-close>✕</button></div>
        <form id="tt-form" novalidate><div class="form-grid">${formHTML(fields)}</div>
        <div class="form-actions"><button class="btn btn-outline" type="button" data-close>Cancel</button><button class="btn btn-primary">Save</button></div></form>`,
        m => m.querySelector('#tt-form').addEventListener('submit', e => {
          e.preventDefault();
          const r = readForm(e.target, fields);
          if (!r.ok) return;
          store.add('timetable', Object.assign(r.data, { classId }));
          closeModal(); toast('Period added', 'success'); timetablePage(root, params);
        }));
    });
    root.querySelectorAll('[data-del]').forEach(a => a.addEventListener('click', e => {
      e.preventDefault();
      store.remove('timetable', a.dataset.del); toast('Period removed', 'success'); timetablePage(root, params);
    }));
  }

  /* ---------- Assignments ---------- */
  function assignmentsPage(root) {
    const list = store.all('assignments');
    root.innerHTML = `
      ${crumbs('Assignments & homework')}
      ${pageHead('Assignments & homework', list.length + ' assignments', `<button class="btn btn-primary" id="as-add">+ New assignment</button>`)}
      <div class="card">
        <div class="tabs" role="tablist">
          <button class="tab active" data-filter="">All</button>
          <button class="tab" data-filter="Open">Open</button>
          <button class="tab" data-filter="Closed">Closed</button>
        </div>
        <div class="table-wrap"><table><thead><tr><th>Title</th><th>Subject</th><th>Class</th><th>Due</th><th>Status</th><th></th></tr></thead>
          <tbody id="as-body">${list.map(a => `<tr data-status="${esc(a.status)}"><td><strong>${esc(a.title)}</strong><div class="small muted">${esc(a.description || '')}</div></td>
            <td>${esc(h.subjectName(a.subjectId))}</td><td>${esc(h.className(a.classId))}</td><td>${esc(a.dueDate)}</td><td>${statusPill(a.status)}</td>
            <td class="gap-row"><button class="btn btn-sm btn-outline" data-toggle="${a.id}">${a.status === 'Open' ? 'Close' : 'Reopen'}</button>
            <button class="btn btn-sm btn-danger" data-del="${a.id}">Delete</button></td></tr>`).join('') ||
            `<tr><td colspan="6">${emptyState('No assignments', 'Create homework for your classes.', '📚')}</td></tr>`}</tbody></table></div>
      </div>
      ${navRow('#/timetable', '#/exams')}`;

    root.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => {
      root.querySelectorAll('.tab').forEach(x => x.classList.toggle('active', x === t));
      root.querySelectorAll('#as-body tr[data-status]').forEach(r => r.style.display = (!t.dataset.filter || r.dataset.status === t.dataset.filter) ? '' : 'none');
    }));
    root.querySelector('#as-add').addEventListener('click', () => {
      const fields = [
        { name: 'title', label: 'Title', required: true },
        { name: 'classId', label: 'Class', type: 'select', options: classOptions(), required: true },
        { name: 'subjectId', label: 'Subject', type: 'select', options: subjectOptions(), required: true },
        { name: 'dueDate', label: 'Due date', type: 'date', required: true },
        { name: 'description', label: 'Instructions', type: 'textarea', full: true },
      ];
      openModal(`<div class="modal-head"><h3>New assignment</h3><button class="icon-btn" data-close>✕</button></div>
        <form id="as-form" novalidate><div class="form-grid">${formHTML(fields)}</div>
        <div class="form-actions"><button class="btn btn-outline" type="button" data-close>Cancel</button><button class="btn btn-primary">Publish</button></div></form>`,
        m => m.querySelector('#as-form').addEventListener('submit', e => {
          e.preventDefault();
          const r = readForm(e.target, fields);
          if (!r.ok) return;
          store.add('assignments', Object.assign(r.data, { status: 'Open' }));
          closeModal(); toast('Assignment published', 'success'); assignmentsPage(root);
        }));
    });
    root.querySelectorAll('[data-toggle]').forEach(b => b.addEventListener('click', () => {
      const a = store.byId('assignments', b.dataset.toggle);
      store.update('assignments', a.id, { status: a.status === 'Open' ? 'Closed' : 'Open' }); assignmentsPage(root);
    }));
    root.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => confirmDialog('Delete this assignment?', () => {
      store.remove('assignments', b.dataset.del); toast('Deleted', 'success'); assignmentsPage(root);
    })));
  }

  /* ---------- Exams ---------- */
  function examsPage(root) {
    const list = store.all('exams');
    root.innerHTML = `
      ${crumbs('Examinations')}
      ${pageHead('Examinations', list.length + ' scheduled exams', `<button class="btn btn-primary" id="ex-add">+ Schedule exam</button>`)}
      <div class="card"><div class="table-wrap"><table><thead><tr><th>Exam</th><th>Type</th><th>Class</th><th>Date</th><th>Total marks</th><th></th></tr></thead>
        <tbody>${list.map(x => `<tr><td><strong>${esc(x.name)}</strong></td><td>${esc(x.type)}</td><td>${esc(h.className(x.classId))}</td><td>${esc(x.date)}</td><td>${x.totalMarks}</td>
          <td class="gap-row"><button class="btn btn-sm btn-outline" data-results="${x.id}">Results</button>
          <button class="btn btn-sm btn-danger" data-del="${x.id}">Delete</button></td></tr>`).join('') ||
          `<tr><td colspan="6">${emptyState('No exams scheduled', '', '🗓️')}</td></tr>`}</tbody></table></div></div>
      ${navRow('#/assignments', '#/results')}`;

    root.querySelector('#ex-add').addEventListener('click', () => {
      const fields = [
        { name: 'name', label: 'Exam name', required: true },
        { name: 'type', label: 'Type', type: 'select', options: ['Monthly', 'Midterm', 'Final'].map(v => ({ value: v, label: v })), required: true },
        { name: 'classId', label: 'Class', type: 'select', options: classOptions(), required: true },
        { name: 'date', label: 'Date', type: 'date', required: true },
        { name: 'totalMarks', label: 'Total marks', type: 'number', min: 1, required: true },
      ];
      openModal(`<div class="modal-head"><h3>Schedule exam</h3><button class="icon-btn" data-close>✕</button></div>
        <form id="ex-form" novalidate><div class="form-grid">${formHTML(fields)}</div>
        <div class="form-actions"><button class="btn btn-outline" type="button" data-close>Cancel</button><button class="btn btn-primary">Save</button></div></form>`,
        m => m.querySelector('#ex-form').addEventListener('submit', e => {
          e.preventDefault();
          const r = readForm(e.target, fields);
          if (!r.ok) return;
          store.add('exams', r.data);
          closeModal(); toast('Exam scheduled', 'success'); examsPage(root);
        }));
    });
    root.querySelectorAll('[data-results]').forEach(b => b.addEventListener('click', () => { location.hash = '#/results?exam=' + b.dataset.results; }));
    root.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => confirmDialog('Delete this exam and its results?', () => {
      store.remove('exams', b.dataset.del);
      store.all('results').filter(r => r.examId === b.dataset.del).forEach(r => store.remove('results', r.id));
      toast('Exam deleted', 'success'); examsPage(root);
    })));
  }

  /* ---------- Results ---------- */
  function resultsPage(root, params) {
    const exams = store.all('exams');
    const examId = params.get('exam') || (exams[0] || {}).id || '';
    const exam = store.byId('exams', examId);
    const students = exam ? store.all('students').filter(s => s.classId === exam.classId) : [];
    const subjects = exam ? store.all('subjects').filter(s => s.classId === exam.classId) : [];
    const rowFor = (sid, subj) => store.all('results').find(r => r.examId === examId && r.studentId === sid && r.subjectId === subj);
    const grade = p => p >= 90 ? 'A+' : p >= 80 ? 'A' : p >= 70 ? 'B' : p >= 60 ? 'C' : p >= 50 ? 'D' : 'F';

    root.innerHTML = `
      ${crumbs('Results')}
      ${pageHead('Examinations & results', exam ? exam.name + ' · ' + h.className(exam.classId) : 'No exam selected', exam ? `<button class="btn btn-outline" id="rs-export">Export CSV</button><button class="btn btn-primary" id="rs-save">Save marks</button>` : '')}
      <div class="card">
        <div class="gap-row mb"><select id="rs-exam" style="max-width:320px">${exams.map(x => `<option value="${x.id}" ${x.id === examId ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
        ${!exam ? emptyState('Schedule an exam first', '', '📝') : !students.length ? emptyState('No students in this class', '', '🎓') : `
        <div class="table-wrap"><table><thead><tr><th>Student</th>${subjects.map(s => `<th>${esc(s.name)} / ${exam.totalMarks}</th>`).join('')}<th>Total %</th><th>Grade</th></tr></thead>
          <tbody>${students.map(s => {
            const cells = subjects.map(sub => {
              const r = rowFor(s.id, sub.id);
              return `<td><input type="number" min="0" max="${exam.totalMarks}" data-st="${s.id}" data-sub="${sub.id}" value="${r ? r.obtained : ''}" style="max-width:90px" aria-label="${esc(s.name)} ${esc(sub.name)}" /></td>`;
            }).join('');
            const vals = subjects.map(sub => (rowFor(s.id, sub.id) || {}).obtained).filter(v => v != null);
            const pct = vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / (vals.length * exam.totalMarks)) * 100) : null;
            return `<tr><td><strong>${esc(s.name)}</strong></td>${cells}<td>${pct == null ? '—' : pct + '%'}</td><td>${pct == null ? '—' : grade(pct)}</td></tr>`;
          }).join('')}</tbody></table></div>`}
      </div>
      ${navRow('#/exams', '#/reports')}`;

    root.querySelector('#rs-exam').addEventListener('change', e => { location.hash = '#/results?exam=' + e.target.value; });
    if (!exam) return;
    root.querySelector('#rs-save').addEventListener('click', () => {
      const inputs = root.querySelectorAll('input[data-st]');
      let bad = false;
      inputs.forEach(inp => { if (inp.value !== '' && (Number(inp.value) < 0 || Number(inp.value) > exam.totalMarks)) bad = true; });
      if (bad) { toast('Marks must be between 0 and ' + exam.totalMarks, 'danger'); return; }
      inputs.forEach(inp => {
        const sid = inp.dataset.st, sub = inp.dataset.sub;
        const existing = rowFor(sid, sub);
        if (inp.value === '') { if (existing) store.remove('results', existing.id); return; }
        const obtained = Number(inp.value);
        if (existing) store.update('results', existing.id, { obtained, total: exam.totalMarks });
        else store.add('results', { examId, studentId: sid, subjectId: sub, obtained, total: exam.totalMarks });
      });
      toast('Marks saved', 'success'); resultsPage(root, params);
    });
    root.querySelector('#rs-export').addEventListener('click', () => downloadCSV(exam.name.replace(/\s+/g, '-') + '.csv', [
      ['Student', ...subjects.map(s => s.name)],
      ...students.map(s => [s.name, ...subjects.map(sub => (rowFor(s.id, sub.id) || {}).obtained ?? '')]),
    ]));
  }

  window.EV = Object.assign(window.EV, {
    pages: Object.assign(window.EV.pages || {}, {
      attendance: { list: attendancePage },
      timetable: { list: timetablePage },
      assignments: { list: assignmentsPage },
      exams: { list: examsPage },
      results: { list: resultsPage },
    }),
  });
})();