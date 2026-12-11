/* Shared UI helpers: escaping, toasts, modals, forms, charts, empty states. */
(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function toast(msg, type = '') {
    const stack = document.getElementById('toasts');
    const el = document.createElement('div');
    el.className = 'toast ' + type;
    el.textContent = msg;
    stack.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  function openModal(html, onMount) {
    const backdrop = document.getElementById('modal-backdrop');
    const modal = document.getElementById('modal');
    modal.innerHTML = html;
    backdrop.classList.remove('hidden');
    modal.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', closeModal));
    if (onMount) onMount(modal);
    const first = modal.querySelector('input,select,textarea,button');
    if (first) first.focus();
  }
  function closeModal() { document.getElementById('modal-backdrop').classList.add('hidden'); }
  function confirmDialog(message, onYes) {
    openModal(`
      <div class="modal-head"><h3>Please confirm</h3></div>
      <p>${esc(message)}</p>
      <div class="form-actions">
        <button class="btn btn-outline" data-close>Cancel</button>
        <button class="btn btn-danger" id="confirm-yes">Yes, continue</button>
      </div>`, m => m.querySelector('#confirm-yes').addEventListener('click', () => { closeModal(); onYes(); }));
  }

  /* Build a form from a field spec. fields: [{name,label,type,options,required,full,value}] */
  function formHTML(fields, values = {}) {
    return fields.map(f => {
      const v = values[f.name] ?? f.value ?? '';
      const span = f.full ? 'grid-column: 1 / -1;' : '';
      let input;
      if (f.type === 'select') {
        input = `<select name="${f.name}" ${f.required ? 'required' : ''}>
          <option value="">Select…</option>
          ${f.options.map(o => `<option value="${esc(o.value)}" ${String(o.value) === String(v) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}
        </select>`;
      } else if (f.type === 'textarea') {
        input = `<textarea name="${f.name}" ${f.required ? 'required' : ''}>${esc(v)}</textarea>`;
      } else {
        input = `<input type="${f.type || 'text'}" name="${f.name}" value="${esc(v)}" ${f.required ? 'required' : ''} ${f.min != null ? 'min="' + f.min + '"' : ''} />`;
      }
      return `<div class="field" style="${span}"><label for="f-${f.name}">${esc(f.label)}${f.required ? ' *' : ''}</label>
        ${input.replace('<select', '<select id="f-' + f.name + '"').replace('<textarea', '<textarea id="f-' + f.name + '"').replace('<input', '<input id="f-' + f.name + '"')}
        <span class="field-error" data-err="${f.name}"></span></div>`;
    }).join('');
  }

  /* Read & validate a form. Returns {ok, data}. */
  function readForm(form, fields) {
    let ok = true; const data = {};
    fields.forEach(f => {
      const el = form.elements[f.name];
      const val = (el.value || '').trim();
      const err = form.querySelector(`[data-err="${f.name}"]`);
      let msg = '';
      if (f.required && !val) msg = f.label + ' is required';
      else if (f.type === 'email' && val && !/^\S+@\S+\.\S+$/.test(val)) msg = 'Enter a valid email';
      else if (f.type === 'number' && val !== '' && isNaN(Number(val))) msg = 'Enter a number';
      else if (f.min != null && val !== '' && Number(val) < f.min) msg = 'Must be at least ' + f.min;
      if (err) err.textContent = msg;
      if (msg) ok = false;
      data[f.name] = f.type === 'number' && val !== '' ? Number(val) : val;
    });
    return { ok, data };
  }

  function emptyState(title, text, emoji = '📭') {
    return `<div class="empty"><div class="emoji">${emoji}</div><h3>${esc(title)}</h3><p>${esc(text || '')}</p></div>`;
  }
  function skeleton(lines = 4) {
    return Array.from({ length: lines }, () => '<div class="skeleton"></div>').join('');
  }
  function pageHead(title, desc, actionsHTML = '') {
    return `<div class="page-head"><div><h1>${esc(title)}</h1><p>${esc(desc || '')}</p></div><div class="gap-row">${actionsHTML}</div></div>`;
  }
  function statusPill(s) {
    const map = { Active: 'success', Paid: 'success', Present: 'success', Approved: 'success', Published: 'success',
      Late: 'warning', Partial: 'warning', Pending: 'warning', Absent: 'danger', Overdue: 'danger', Suspended: 'danger', Rejected: 'danger' };
    return `<span class="pill ${map[s] || ''}">${esc(s)}</span>`;
  }

  /* Vertical bar chart using CSS. data: [{label,value}] */
  function barChart(data, fmt = v => v) {
    const max = Math.max(1, ...data.map(d => d.value));
    return `<div class="bar-chart">${data.map(d => `
      <div class="bar-col" title="${esc(d.label)}: ${esc(fmt(d.value))}">
        <span class="bar-value">${esc(fmt(d.value))}</span>
        <div class="bar" style="height:${Math.round((d.value / max) * 100)}%"></div>
        <span class="bar-label">${esc(d.label)}</span>
      </div>`).join('')}</div>`;
  }
  function donut(percent, color = 'var(--blue)') {
    return `<div class="donut" style="background: conic-gradient(${color} ${percent}%, var(--border) 0)"></div>
      <p class="muted small" style="text-align:center;margin-top:.6rem">${percent}% </p>`;
  }
  function progress(p) { return `<div class="progress"><span style="width:${Math.min(100, Math.max(0, p))}%"></span></div>`; }
  function statCard(label, value, icon, color = 'var(--blue)', delta = '') {
    return `<div class="card stat">
      <span class="icon-chip" style="background:${color}">${icon}</span>
      <span class="label">${esc(label)}</span>
      <span class="value">${esc(value)}</span>
      ${delta ? `<span class="delta">${esc(delta)}</span>` : ''}
    </div>`;
  }
  function downloadCSV(filename, rows) {
    const csv = rows.map(r => r.map(c => '"' + String(c ?? '').replace(/"/g, '""') + '"').join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = filename; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('Exported ' + filename, 'success');
  }
  function printPage() { window.print(); }

  window.EV = Object.assign(window.EV || {}, {
    ui: { esc, toast, openModal, closeModal, confirmDialog, formHTML, readForm, emptyState, skeleton, pageHead, statusPill, barChart, donut, progress, statCard, downloadCSV, printPage },
  });
})();