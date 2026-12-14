/* Question bank: searchable, filterable, sortable list with pagination (load more),
   create/edit/duplicate/delete, bulk select + bulk delete and a detail preview.
   Data is stored in the "questions" collection via window.EV.store (localStorage).
   Access: admin and teacher only (enforced in the router and by the nav). */
(function () {
  const { store, h, ui } = window.EV;
  const { esc, pageHead, emptyState, formHTML, readForm, openModal, closeModal, confirmDialog, toast, downloadCSV, statusPill } = ui;

  const TYPES = ['Multiple choice', 'True / False', 'Short answer'];
  const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];
  const DIFF_RANK = { Easy: 1, Medium: 2, Hard: 3 };
  const PAGE_SIZE = 8;

  /* Module-level view state: survives re-renders within the session. */
  let limit = PAGE_SIZE;
  let sortMode = 'newest';
  let selected = new Set();

  function crumbs(label) {
    return `<div class="gap-row small muted mb"><a href="#/dashboard">Dashboard</a> › <span>${esc(label)}</span></div>`;
  }
  function navRow(prev, next) {
    return `<div class="gap-row mt" style="justify-content:space-between">
      ${prev ? `<button class="btn btn-outline" data-nav="${prev}">← Back</button>` : '<span></span>'}
      <div class="gap-row"><button class="btn btn-outline" data-nav="#/dashboard">Dashboard</button>
      ${next ? `<button class="btn btn-primary" data-nav="${next}">Next →</button>` : ''}</div></div>`;
  }
  function diffPill(d) {
    const map = { Easy: 'success', Medium: 'warning', Hard: 'danger' };
    return `<span class="pill ${map[d] || ''}">${esc(d)}</span>`;
  }

  /* Apply the current search, filters and sort to the collection. */
  function filtered(root) {
    const q = (root.querySelector('#qb-search') || {}).value || '';
    const subject = (root.querySelector('#qb-subject') || {}).value || '';
    const cls = (root.querySelector('#qb-class') || {}).value || '';
    const diff = (root.querySelector('#qb-diff') || {}).value || '';
    const type = (root.querySelector('#qb-type') || {}).value || '';
    const needle = q.trim().toLowerCase();
    let list = store.all('questions').filter(x =>
      (!needle || (x.text + ' ' + (x.topic || '')).toLowerCase().includes(needle)) &&
      (!subject || x.subjectId === subject) &&
      (!cls || x.classId === cls) &&
      (!diff || x.difficulty === diff) &&
      (!type || x.type === type)
    );
    const by = {
      newest: (a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')),
      oldest: (a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')),
      'marks-desc': (a, b) => b.marks - a.marks,
      'marks-asc': (a, b) => a.marks - b.marks,
      difficulty: (a, b) => (DIFF_RANK[b.difficulty] || 0) - (DIFF_RANK[a.difficulty] || 0),
    }[sortMode];
    return list.sort(by);
  }

  function rowsHTML(list) {
    return list.map(q => `<tr class="qb-row">
      <td><input type="checkbox" data-select="${q.id}" aria-label="Select question" ${selected.has(q.id) ? 'checked' : ''} style="width:auto" /></td>
      <td><strong>${esc(q.text.length > 90 ? q.text.slice(0, 90) + '…' : q.text)}</strong>
        <div class="small muted">${esc(q.topic || '—')} · ${esc(q.type)}</div></td>
      <td>${esc(h.subjectName(q.subjectId))}</td>
      <td>${esc(h.className(q.classId))}</td>
      <td>${q.marks}</td>
      <td>${diffPill(q.difficulty)}</td>
      <td class="gap-row">
        <button class="btn btn-sm btn-outline" data-view="${q.id}">View</button>
        <button class="btn btn-sm btn-outline" data-edit="${q.id}">Edit</button>
        <button class="btn btn-sm btn-outline" data-dup="${q.id}">Duplicate</button>
        <button class="btn btn-sm btn-danger" data-del="${q.id}">Delete</button>
      </td></tr>`).join('');
  }

  function list(root) {
    const all = store.all('questions');
    const list = filtered(root);
    const visible = list.slice(0, limit);
    selected = new Set([...selected].filter(id => list.some(q => q.id === id)));

    root.innerHTML = `
      ${crumbs('Question bank')}
      ${pageHead('Question bank', all.length + ' questions · ' + list.length + ' matching filters',
        `<button class="btn btn-outline" id="qb-export">Export CSV</button>
         <button class="btn btn-primary" id="qb-add">+ Add question</button>`)}
      <div class="card">
        <div class="gap-row mb">
          <input id="qb-search" type="search" placeholder="Search text or topic…" aria-label="Search questions" style="max-width:240px" />
          <select id="qb-subject" aria-label="Filter by subject" style="max-width:180px"><option value="">All subjects</option>
            ${store.all('subjects').map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select>
          <select id="qb-class" aria-label="Filter by class" style="max-width:180px"><option value="">All classes</option>
            ${store.all('classes').map(c => `<option value="${c.id}">${esc(h.className(c.id))}</option>`).join('')}</select>
          <select id="qb-diff" aria-label="Filter by difficulty" style="max-width:150px"><option value="">Any difficulty</option>
            ${DIFFICULTIES.map(d => `<option>${d}</option>`).join('')}</select>
          <select id="qb-type" aria-label="Filter by type" style="max-width:180px"><option value="">Any type</option>
            ${TYPES.map(t => `<option>${t}</option>`).join('')}</select>
          <select id="qb-sort" aria-label="Sort questions" style="max-width:170px">
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="marks-desc">Marks (high → low)</option>
            <option value="marks-asc">Marks (low → high)</option>
            <option value="difficulty">Hardest first</option>
          </select>
        </div>
        <div class="gap-row mb" id="qb-bulk" ${selected.size ? '' : 'hidden'}>
          <strong class="small">${selected.size} selected</strong>
          <button class="btn btn-sm btn-danger" id="qb-bulk-del">Delete selected</button>
          <button class="btn btn-sm btn-outline" id="qb-bulk-clear">Clear selection</button>
        </div>
        <div class="table-wrap"><table><thead><tr>
          <th><input type="checkbox" id="qb-all" aria-label="Select all" style="width:auto" /></th>
          <th>Question</th><th>Subject</th><th>Class</th><th>Marks</th><th>Difficulty</th><th></th>
        </tr></thead>
        <tbody>${rowsHTML(visible) || `<tr><td colspan="7">${emptyState('No questions found', 'Adjust the filters or add a new question.', '❓')}</td></tr>`}</tbody></table></div>
        ${list.length > limit ? `<div class="mt" style="text-align:center"><button class="btn btn-outline" id="qb-more">Load more (${list.length - limit} remaining)</button></div>` : ''}
      </div>
      ${navRow('#/exams', '#/assignments')}`;

    /* Filters and sorting: reset the pagination window on change. */
    ['#qb-search', '#qb-subject', '#qb-class', '#qb-diff', '#qb-type'].forEach(sel => {
      root.querySelector(sel).addEventListener('input', () => { limit = PAGE_SIZE; list(root); });
    });
    const sortSel = root.querySelector('#qb-sort');
    sortSel.value = sortMode;
    sortSel.addEventListener('change', () => { sortMode = sortSel.value; limit = PAGE_SIZE; list(root); });

    /* Bulk selection */
    root.querySelector('#qb-all').addEventListener('change', e => {
      visible.forEach(q => e.target.checked ? selected.add(q.id) : selected.delete(q.id));
      list(root);
    });
    root.querySelectorAll('[data-select]').forEach(cb => cb.addEventListener('change', () => {
      cb.checked ? selected.add(cb.dataset.select) : selected.delete(cb.dataset.select);
      list(root);
    }));
    root.querySelector('#qb-bulk-del').addEventListener('click', () =>
      confirmDialog('Delete ' + selected.size + ' selected question(s)? This cannot be undone.', () => {
        selected.forEach(id => store.remove('questions', id));
        toast(selected.size + ' question(s) deleted', 'success');
        selected.clear(); limit = PAGE_SIZE; list(root);
      }));
    root.querySelector('#qb-bulk-clear').addEventListener('click', () => { selected.clear(); list(root); });

    const more = root.querySelector('#qb-more');
    if (more) more.addEventListener('click', () => { limit += PAGE_SIZE; list(root); });

    root.querySelector('#qb-add').addEventListener('click', () => questionForm(null, () => list(root)));
    root.querySelector('#qb-export').addEventListener('click', () => downloadCSV('question-bank.csv', [
      ['Question', 'Type', 'Options', 'Correct', 'Marks', 'Subject', 'Class', 'Topic', 'Difficulty'],
      ...list.map(q => [q.text, q.type, (q.options || []).join(' | '), q.correct, q.marks, h.subjectName(q.subjectId), h.className(q.classId), q.topic || '', q.difficulty]),
    ]));
    root.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => preview(store.byId('questions', b.dataset.view))));
    root.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => questionForm(store.byId('questions', b.dataset.edit), () => list(root))));
    root.querySelectorAll('[data-dup]').forEach(b => b.addEventListener('click', () => {
      const q = store.byId('questions', b.dataset.dup);
      store.add('questions', Object.assign({}, q, { text: q.text + ' (copy)', createdAt: h.today() }));
      toast('Question duplicated', 'success'); list(root);
    }));
    root.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () =>
      confirmDialog('Delete this question?', () => {
        store.remove('questions', b.dataset.del); toast('Question deleted', 'success'); list(root);
      })));
  }

  /* Detail preview: full question with options and the correct answer marked. */
  function preview(q) {
    if (!q) { toast('Question not found', 'danger'); return; }
    const optionsHTML = (q.options || []).length
      ? `<ul style="list-style:none;padding:0">${q.options.map(o => `
          <li class="list-item"><span class="dot" style="background:${o === q.correct ? 'var(--success)' : 'var(--border)'}"></span>
          ${esc(o)} ${o === q.correct ? '<span class="pill success right">Correct</span>' : ''}</li>`).join('')}</ul>`
      : `<p class="muted">Open-ended question — no options.</p>`;
    openModal(`
      <div class="modal-head"><h3>Question preview</h3><button class="icon-btn" data-close aria-label="Close">✕</button></div>
      <p><strong>${esc(q.text)}</strong></p>
      ${optionsHTML}
      <p class="small">Correct answer: <strong>${esc(q.correct)}</strong></p>
      <div class="gap-row small muted">
        <span class="pill">${esc(q.type)}</span>${diffPill(q.difficulty)}
        <span>${q.marks} marks</span><span>${esc(h.subjectName(q.subjectId))}</span><span>${esc(h.className(q.classId))}</span>
      </div>
      <div class="form-actions"><button class="btn btn-outline" data-close>Close</button></div>`, () => {});
  }

  /* Create / edit form with inline validation. */
  function questionForm(existing, done) {
    const fields = [
      { name: 'text', label: 'Question text', type: 'textarea', required: true, full: true },
      { name: 'type', label: 'Question type', type: 'select', required: true, options: TYPES.map(t => ({ value: t, label: t })) },
      { name: 'subjectId', label: 'Subject', type: 'select', required: true, options: store.all('subjects').map(s => ({ value: s.id, label: s.name })) },
      { name: 'classId', label: 'Class', type: 'select', required: true, options: store.all('classes').map(c => ({ value: c.id, label: h.className(c.id) })) },
      { name: 'topic', label: 'Topic' },
      { name: 'difficulty', label: 'Difficulty', type: 'select', required: true, options: DIFFICULTIES.map(d => ({ value: d, label: d })) },
      { name: 'marks', label: 'Marks', type: 'number', min: 1, required: true },
      { name: 'options', label: 'Options (comma separated, for MCQ / True-False)', full: true },
      { name: 'correct', label: 'Correct answer', required: true, full: true },
    ];
    const values = existing ? Object.assign({}, existing, { options: (existing.options || []).join(', ') })
      : { type: 'Multiple choice', difficulty: 'Easy', marks: 1 };
    openModal(`
      <div class="modal-head"><h3>${existing ? 'Edit question' : 'Add question'}</h3><button class="icon-btn" data-close aria-label="Close">✕</button></div>
      <form id="q-form" novalidate><div class="form-grid">${formHTML(fields, values)}</div>
      <div class="form-actions"><button class="btn btn-outline" type="button" data-close>Cancel</button>
      <button class="btn btn-primary" type="submit">${existing ? 'Save changes' : 'Add question'}</button></div></form>`,
      m => m.querySelector('#q-form').addEventListener('submit', e => {
        e.preventDefault();
        const r = readForm(e.target, fields);
        if (!r.ok) return;
        const options = r.data.type === 'Short answer' ? []
          : (r.data.options || '').split(',').map(s => s.trim()).filter(Boolean);
        if (r.data.type !== 'Short answer' && options.length < 2) {
          const err = e.target.querySelector('[data-err="options"]');
          if (err) err.textContent = 'Provide at least 2 options (comma separated)';
          return;
        }
        if (r.data.type === 'True / False') {
          options.length = 0; options.push('True', 'False');
        }
        if (options.length && !options.includes(r.data.correct.trim())) {
          const err = e.target.querySelector('[data-err="correct"]');
          if (err) err.textContent = 'The correct answer must match one of the options';
          return;
        }
        const row = {
          text: r.data.text, type: r.data.type, options, correct: r.data.correct.trim(),
          marks: r.data.marks, subjectId: r.data.subjectId, classId: r.data.classId,
          topic: r.data.topic, difficulty: r.data.difficulty,
        };
        if (existing) store.update('questions', existing.id, row);
        else store.add('questions', Object.assign(row, { createdAt: h.today() }));
        closeModal();
        toast(existing ? 'Question updated' : 'Question added to the bank', 'success');
        done();
      }));
  }

  window.EV = Object.assign(window.EV, {
    pages: Object.assign(window.EV.pages || {}, {
      questions: { list },
    }),
  });
})();