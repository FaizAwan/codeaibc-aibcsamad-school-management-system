/* Finance: fee structures, invoices, payments, expenses, staff & payroll. Exposes window.EV.pages.finance.

   Invoice status rules (used everywhere in this file):
   - Paid     : balance is zero (fully settled)
   - Partial  : some money received, balance still due and due date not passed
   - Unpaid   : nothing received yet and due date not passed
   - Overdue  : balance still due and the due date has passed (any paid amount)
   The status is recalculated whenever an invoice is created, paid or discounted. */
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
  function studentOptions() { return store.all('students').map(s => ({ value: s.id, label: s.name + ' (' + s.studentId + ')' })); }

  /* Calculates the status of an invoice from its amounts and due date (see rules above). */
  function computeStatus(inv) {
    const balance = h.invoiceBalance(inv);
    if (balance <= 0) return 'Paid';
    const overdue = inv.dueDate < h.today();
    if (overdue) return 'Overdue';
    return inv.paid > 0 ? 'Partial' : 'Unpaid';
  }

  /* ---------- Fee management ---------- */
  function feesPage(root) {
    const structures = store.all('fees');
    root.innerHTML = `
      ${crumbs('Fee management')}
      ${pageHead('Fee management', structures.length + ' fee structures', `<button class="btn btn-primary" id="fs-add">+ New fee</button>`)}
      <div class="card"><div class="table-wrap"><table><thead><tr><th>Title</th><th>Category</th><th>Applies to</th><th>Amount</th><th></th></tr></thead>
        <tbody>${structures.map(f => `<tr><td><strong>${esc(f.title)}</strong></td><td>${esc(f.category)}</td>
          <td>${f.classId ? esc(h.className(f.classId)) : 'All classes'}</td><td>${h.money(f.amount)}</td>
          <td class="gap-row"><button class="btn btn-sm btn-outline" data-edit="${f.id}">Edit</button>
          <button class="btn btn-sm btn-danger" data-del="${f.id}">Delete</button></td></tr>`).join('') ||
          `<tr><td colspan="5">${emptyState('No fee structures', '', '💳')}</td></tr>`}</tbody></table></div></div>
      ${navRow('#/dashboard', '#/invoices')}`;

    root.querySelector('#fs-add').addEventListener('click', () => feeForm(null, () => feesPage(root)));
    root.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => feeForm(store.byId('fees', b.dataset.edit), () => feesPage(root))));
    root.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => confirmDialog('Delete this fee structure?', () => {
      store.remove('fees', b.dataset.del); toast('Fee deleted', 'success'); feesPage(root);
    })));
  }

  function feeForm(existing, done) {
    const fields = [
      { name: 'title', label: 'Title', required: true },
      { name: 'category', label: 'Category', type: 'select', required: true, options: ['Tuition', 'Laboratory', 'Transport', 'Library', 'Exam', 'Other'].map(v => ({ value: v, label: v })) },
      { name: 'classId', label: 'Class (blank = all)', type: 'select', options: store.all('classes').map(c => ({ value: c.id, label: h.className(c.id) })) },
      { name: 'amount', label: 'Amount (PKR)', type: 'number', min: 0, required: true },
    ];
    openModal(`
      <div class="modal-head"><h3>${existing ? 'Edit fee' : 'New fee structure'}</h3><button class="icon-btn" data-close>✕</button></div>
      <form id="fee-form" novalidate><div class="form-grid">${formHTML(fields, existing || {})}</div>
        <div class="form-actions"><button class="btn btn-outline" type="button" data-close>Cancel</button><button class="btn btn-primary">Save</button></div></form>`,
      m => m.querySelector('#fee-form').addEventListener('submit', e => {
        e.preventDefault();
        const r = readForm(e.target, fields);
        if (!r.ok) return;
        if (!r.data.classId) r.data.classId = null;
        if (existing) store.update('fees', existing.id, r.data); else store.add('fees', r.data);
        closeModal(); toast('Fee saved', 'success'); done();
      }));
  }

  /* ---------- Invoices ---------- */
  function invoicesPage(root, params) {
    const filter = params.get('status') || '';
    const all = store.all('invoices');
    const list = all.filter(i => !filter || computeStatus(i) === filter);
    root.innerHTML = `
      ${crumbs('Invoices')}
      ${pageHead('Invoices', all.length + ' invoices issued', `<button class="btn btn-outline" id="inv-export">Export CSV</button><button class="btn btn-primary" id="inv-add">+ Generate invoice</button>`)}
      <div class="card">
        <div class="tabs">
          ${['', 'Unpaid', 'Partial', 'Paid', 'Overdue'].map(s => `<button class="tab ${s === filter ? 'active' : ''}" data-status="${s}">${s || 'All'}</button>`).join('')}
        </div>
        <div class="table-wrap"><table><thead><tr><th>No.</th><th>Student</th><th>Title</th><th>Amount</th><th>Discount</th><th>Paid</th><th>Balance</th><th>Due</th><th>Status</th><th></th></tr></thead>
          <tbody>${list.map(i => {
            const status = computeStatus(i);
            return `<tr><td>${esc(i.no)}</td><td>${esc(h.studentName(i.studentId))}</td><td>${esc(i.title)}</td>
            <td>${h.money(i.amount)}</td><td>${h.money(i.discount || 0)}</td><td>${h.money(i.paid)}</td>
            <td><strong>${h.money(h.invoiceBalance(i))}</strong></td><td>${esc(i.dueDate)}</td><td>${statusPill(status)}</td>
            <td class="gap-row">${h.invoiceBalance(i) > 0 ? `<button class="btn btn-sm btn-success" data-pay="${i.id}">Pay</button>` : ''}
            <button class="btn btn-sm btn-outline" data-discount="${i.id}">Discount</button></td></tr>`;
          }).join('') ||
            `<tr><td colspan="10">${emptyState('No invoices here', 'Change the filter or generate a new invoice.', '🧾')}</td></tr>`}</tbody></table></div>
      </div>
      ${navRow('#/fees', '#/payments')}`;

    root.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => { location.hash = '#/invoices' + (t.dataset.status ? '?status=' + t.dataset.status : ''); }));
    root.querySelector('#inv-add').addEventListener('click', () => invoiceForm(() => invoicesPage(root, params)));
    root.querySelector('#inv-export').addEventListener('click', () => downloadCSV('invoices.csv', [
      ['No', 'Student', 'Title', 'Amount', 'Discount', 'Paid', 'Balance', 'Due', 'Status'],
      ...list.map(i => [i.no, h.studentName(i.studentId), i.title, i.amount, i.discount || 0, i.paid, h.invoiceBalance(i), i.dueDate, computeStatus(i)]),
    ]));
    root.querySelectorAll('[data-pay]').forEach(b => b.addEventListener('click', () => paymentForm(b.dataset.pay, () => invoicesPage(root, params))));
    root.querySelectorAll('[data-discount]').forEach(b => b.addEventListener('click', () => discountForm(b.dataset.discount, () => invoicesPage(root, params))));
  }

  /* Invoice form: fee options use the fee id as value; the fee is looked up with store.byId. */
  function invoiceForm(done) {
    const fields = [
      { name: 'studentId', label: 'Student', type: 'select', options: studentOptions(), required: true },
      { name: 'feeId', label: 'Fee', type: 'select', options: store.all('fees').map(f => ({ value: f.id, label: f.title + ' (' + h.money(f.amount) + ')' })), required: true },
      { name: 'dueDate', label: 'Due date', type: 'date', required: true },
    ];
    openModal(`
      <div class="modal-head"><h3>Generate invoice</h3><button class="icon-btn" data-close>✕</button></div>
      <form id="inv-form" novalidate><div class="form-grid">${formHTML(fields)}</div>
        <div class="form-actions"><button class="btn btn-outline" type="button" data-close>Cancel</button><button class="btn btn-primary">Generate</button></div></form>`,
      m => m.querySelector('#inv-form').addEventListener('submit', e => {
        e.preventDefault();
        const r = readForm(e.target, fields);
        if (!r.ok) return;
        const fee = store.byId('fees', r.data.feeId);
        if (!fee) { toast('Please choose a valid fee', 'danger'); return; }
        const draft = {
          no: store.nextInvoiceNo(), studentId: r.data.studentId, title: fee.title, amount: fee.amount,
          discount: 0, paid: 0, dueDate: r.data.dueDate,
        };
        draft.status = computeStatus(draft); // Unpaid or Overdue, depending on the due date
        store.add('invoices', draft);
        closeModal(); toast('Invoice ' + draft.no + ' generated', 'success'); done();
      }));
  }

  function discountForm(invoiceId, done) {
    const inv = store.byId('invoices', invoiceId);
    const fields = [{ name: 'discount', label: 'Discount (PKR)', type: 'number', min: 0, required: true }];
    openModal(`
      <div class="modal-head"><h3>Apply discount · ${esc(inv.no)}</h3><button class="icon-btn" data-close>✕</button></div>
      <form id="dc-form" novalidate><div class="form-grid">${formHTML(fields, { discount: inv.discount || 0 })}</div>
        <div class="form-actions"><button class="btn btn-outline" type="button" data-close>Cancel</button><button class="btn btn-primary">Apply</button></div></form>`,
      m => m.querySelector('#dc-form').addEventListener('submit', e => {
        e.preventDefault();
        const r = readForm(e.target, fields);
        if (!r.ok) return;
        if (r.data.discount > inv.amount) { toast('Discount cannot exceed the invoice amount', 'danger'); return; }
        const updated = store.update('invoices', inv.id, { discount: r.data.discount });
        store.update('invoices', inv.id, { status: computeStatus(updated) });
        closeModal(); toast('Discount applied', 'success'); done();
      }));
  }

  /* ---------- Payments: record a receipt against an invoice ---------- */
  function paymentForm(invoiceId, done) {
    const inv = store.byId('invoices', invoiceId);
    const balance = h.invoiceBalance(inv);
    const fields = [
      { name: 'amount', label: 'Amount (PKR)', type: 'number', min: 1, required: true },
      { name: 'method', label: 'Method', type: 'select', required: true, options: ['Cash', 'Bank Transfer', 'Online'].map(v => ({ value: v, label: v })) },
    ];
    openModal(`
      <div class="modal-head"><h3>Record payment · ${esc(inv.no)}</h3><button class="icon-btn" data-close>✕</button></div>
      <p class="small muted">Balance due: <strong>${h.money(balance)}</strong></p>
      <form id="pay-form" novalidate><div class="form-grid">${formHTML(fields, { amount: balance })}</div>
        <div class="form-actions"><button class="btn btn-outline" type="button" data-close>Cancel</button><button class="btn btn-success">Record payment</button></div></form>`,
      m => m.querySelector('#pay-form').addEventListener('submit', e => {
        e.preventDefault();
        const r = readForm(e.target, fields);
        if (!r.ok) return;
        if (r.data.amount > balance) { toast('Amount is more than the balance', 'danger'); return; }
        const updated = store.update('invoices', inv.id, { paid: inv.paid + r.data.amount });
        store.update('invoices', inv.id, { status: computeStatus(updated) });
        const receipt = store.nextReceiptNo();
        store.add('payments', {
          invoiceId: inv.id, studentId: inv.studentId, amount: r.data.amount, method: r.data.method,
          date: h.today(), receipt,
        });
        closeModal(); toast('Payment recorded · ' + receipt, 'success'); done();
      }));
  }

  /* ---------- Payments list / receipts ---------- */
  function paymentsPage(root) {
    const list = store.all('payments').slice().sort((a, b) => b.date.localeCompare(a.date));
    const total = list.reduce((s, p) => s + p.amount, 0);
    root.innerHTML = `
      ${crumbs('Payments & receipts')}
      ${pageHead('Payments & receipts', h.money(total) + ' collected in total', `<button class="btn btn-outline" id="pay-export">Export CSV</button>`)}
      <div class="card">
        <div class="gap-row mb"><input id="pay-search" type="search" placeholder="Search receipt or student…" style="max-width:300px" aria-label="Search payments" /></div>
        <div class="table-wrap"><table><thead><tr><th>Receipt</th><th>Date</th><th>Student</th><th>Method</th><th>Amount</th><th></th></tr></thead>
          <tbody id="pay-body">${list.map(p => `<tr class="pay-row"><td>${esc(p.receipt)}</td><td>${esc(p.date)}</td><td>${esc(h.studentName(p.studentId))}</td>
            <td>${esc(p.method)}</td><td>${h.money(p.amount)}</td><td><button class="btn btn-sm btn-outline" data-receipt="${p.id}">View</button></td></tr>`).join('') ||
            `<tr><td colspan="6">${emptyState('No payments yet', '', '💰')}</td></tr>`}</tbody></table></div>
      </div>
      ${navRow('#/invoices', '#/expenses')}`;

    const search = root.querySelector('#pay-search');
    search.addEventListener('input', () => {
      const q = search.value.trim().toLowerCase();
      root.querySelectorAll('.pay-row').forEach(r => { r.style.display = r.textContent.toLowerCase().includes(q) ? '' : 'none'; });
    });
    root.querySelector('#pay-export').addEventListener('click', () => downloadCSV('payments.csv', [
      ['Receipt', 'Date', 'Student', 'Method', 'Amount'],
      ...list.map(p => [p.receipt, p.date, h.studentName(p.studentId), p.method, p.amount]),
    ]));
    root.querySelectorAll('[data-receipt]').forEach(b => b.addEventListener('click', () => {
      const p = store.byId('payments', b.dataset.receipt);
      openModal(`
        <div class="modal-head"><h3>Receipt ${esc(p.receipt)}</h3><button class="icon-btn" data-close>✕</button></div>
        <p><strong>${esc(store.get().school.name)}</strong></p>
        <p>Student: ${esc(h.studentName(p.studentId))}<br/>Date: ${esc(p.date)}<br/>Method: ${esc(p.method)}</p>
        <p><strong>Amount paid: ${h.money(p.amount)}</strong></p>
        <div class="form-actions"><button class="btn btn-outline" data-close>Close</button><button class="btn btn-primary" id="rc-print">Print</button></div>`,
        m => m.querySelector('#rc-print').addEventListener('click', () => window.print()));
    }));
  }

  /* ---------- Expenses ---------- */
  function expensesPage(root) {
    const list = store.all('expenses').slice().sort((a, b) => b.date.localeCompare(a.date));
    const total = list.reduce((s, e) => s + e.amount, 0);
    root.innerHTML = `
      ${crumbs('Expenses')}
      ${pageHead('Expenses', h.money(total) + ' spent in total', `<button class="btn btn-primary" id="ex-add">+ Add expense</button>`)}
      <div class="card"><div class="table-wrap"><table><thead><tr><th>Date</th><th>Title</th><th>Category</th><th>Amount</th><th></th></tr></thead>
        <tbody>${list.map(e => `<tr><td>${esc(e.date)}</td><td>${esc(e.title)}</td><td>${esc(e.category)}</td><td>${h.money(e.amount)}</td>
          <td><button class="btn btn-sm btn-danger" data-del="${e.id}">Delete</button></td></tr>`).join('') ||
          `<tr><td colspan="5">${emptyState('No expenses recorded', '', '🧮')}</td></tr>`}</tbody></table></div></div>
      ${navRow('#/payments', '#/payroll')}`;

    root.querySelector('#ex-add').addEventListener('click', () => {
      const fields = [
        { name: 'title', label: 'Title', required: true },
        { name: 'category', label: 'Category', type: 'select', required: true, options: ['Utilities', 'Laboratory', 'Office', 'Maintenance', 'Events', 'Other'].map(v => ({ value: v, label: v })) },
        { name: 'amount', label: 'Amount (PKR)', type: 'number', min: 1, required: true },
        { name: 'date', label: 'Date', type: 'date', required: true },
      ];
      openModal(`
        <div class="modal-head"><h3>Add expense</h3><button class="icon-btn" data-close>✕</button></div>
        <form id="exp-form" novalidate><div class="form-grid">${formHTML(fields, { date: h.today() })}</div>
          <div class="form-actions"><button class="btn btn-outline" type="button" data-close>Cancel</button><button class="btn btn-primary">Save</button></div></form>`,
        m => m.querySelector('#exp-form').addEventListener('submit', e => {
          e.preventDefault();
          const r = readForm(e.target, fields);
          if (!r.ok) return;
          store.add('expenses', r.data); closeModal(); toast('Expense saved', 'success'); expensesPage(root);
        }));
    });
    root.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => confirmDialog('Delete this expense?', () => {
      store.remove('expenses', b.dataset.del); toast('Expense deleted', 'success'); expensesPage(root);
    })));
  }

  /* ---------- Staff & payroll ---------- */
  function payrollPage(root) {
    const staff = store.all('teachers');
    const monthly = staff.reduce((s, t) => s + (t.salary || 0), 0);
    const monthTitle = 'Payroll – ' + h.monthName();
    const alreadyRun = store.all('expenses').some(e => e.title === monthTitle);
    root.innerHTML = `
      ${crumbs('Staff & payroll')}
      ${pageHead('Staff & payroll', h.money(monthly) + ' monthly payroll', `<button class="btn btn-outline" id="pr-export">Export CSV</button><button class="btn btn-success" id="pr-run">${alreadyRun ? 'Payroll already run' : 'Run payroll'}</button>`)}
      <div class="card"><div class="table-wrap"><table><thead><tr><th>Employee</th><th>Emp. ID</th><th>Role</th><th>Base salary</th><th>Status</th></tr></thead>
        <tbody>${staff.map(t => `<tr><td><div class="cell-user"><span class="avatar">${h.initials(t.name)}</span>${esc(t.name)}</div></td>
          <td>${esc(t.empId)}</td><td>Teacher · ${esc(t.qualification)}</td><td>${h.money(t.salary)}</td><td>${statusPill(t.status)}</td></tr>`).join('') ||
          `<tr><td colspan="5">${emptyState('No staff', '', '👥')}</td></tr>`}</tbody></table></div></div>
      ${navRow('#/expenses', '#/library')}`;

    root.querySelector('#pr-export').addEventListener('click', () => downloadCSV('payroll.csv', [
      ['Employee', 'Emp ID', 'Base salary'], ...staff.map(t => [t.name, t.empId, t.salary]),
    ]));
    root.querySelector('#pr-run').addEventListener('click', () => {
      if (store.all('expenses').some(e => e.title === monthTitle)) {
        toast('Payroll for this month has already been run', 'warning');
        return;
      }
      confirmDialog('Run payroll for ' + h.monthName() + '? This records salary expenses.', () => {
        store.add('expenses', { title: monthTitle, category: 'Payroll', amount: monthly, date: h.today() });
        toast('Payroll processed for ' + staff.length + ' staff', 'success');
        payrollPage(root);
      });
    });
  }

  window.EV = Object.assign(window.EV, {
    pages: Object.assign(window.EV.pages || {}, {
      finance: {
        fees: feesPage,
        invoices: invoicesPage,
        payments: paymentsPage,
        expenses: expensesPage,
        payroll: payrollPage,
      },
    }),
  });
})();