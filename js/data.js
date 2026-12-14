/* EDUVERSE data layer: seeded demo school stored in localStorage.
   All modules read/write through window.EV.store so every screen stays consistent.
   Includes routes (transport), issues (library loans), questions (question bank)
   plus a migration that fills collections added after an older version was saved in this browser. */
(function () {
  const KEY = 'eduverse.v1';
  const ID = () => Math.random().toString(36).slice(2, 10);
  const today = () => new Date().toISOString().slice(0, 10);
  const daysFromNow = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };

  function monthName() { return new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' }); }

  function seed() {
    const classes = [
      { id: 'c6', name: 'Class 6', section: 'A', teacherId: 't1', capacity: 30 },
      { id: 'c7', name: 'Class 7', section: 'A', teacherId: 't2', capacity: 30 },
      { id: 'c8', name: 'Class 8', section: 'B', teacherId: 't1', capacity: 28 },
      { id: 'c9', name: 'Class 9', section: 'A', teacherId: 't3', capacity: 32 },
    ];
    const subjects = [
      { id: 's1', name: 'Mathematics', code: 'MTH', category: 'Core', classId: 'c6', teacherId: 't1' },
      { id: 's2', name: 'English', code: 'ENG', category: 'Languages', classId: 'c6', teacherId: 't2' },
      { id: 's3', name: 'Science', code: 'SCI', category: 'Core', classId: 'c7', teacherId: 't3' },
      { id: 's4', name: 'Urdu', code: 'URD', category: 'Languages', classId: 'c7', teacherId: 't2' },
      { id: 's5', name: 'Computer Science', code: 'CSC', category: 'Electives', classId: 'c9', teacherId: 't3' },
    ];
    const teachers = [
      { id: 't1', name: 'Ayesha Khan', empId: 'EMP-101', email: 'ayesha@eduverse.pk', phone: '0300-1111111', qualification: 'M.Sc Mathematics', experience: 8, salary: 95000, status: 'Active' },
      { id: 't2', name: 'Bilal Ahmed', empId: 'EMP-102', email: 'bilal@eduverse.pk', phone: '0321-2222222', qualification: 'M.A English', experience: 5, salary: 82000, status: 'Active' },
      { id: 't3', name: 'Sana Iqbal', empId: 'EMP-103', email: 'sana@eduverse.pk', phone: '0333-3333333', qualification: 'M.Sc Physics', experience: 6, salary: 88000, status: 'Active' },
    ];
    const students = [
      { id: 'st1', name: 'Hamza Ali', rollNo: 1, classId: 'c6', gender: 'Male', dob: '2013-04-12', guardian: 'Tariq Ali', parentId: 'p1', phone: '0300-9000001', address: 'Lahore', status: 'Active', studentId: 'EV-2025-0001' },
      { id: 'st2', name: 'Fatima Zahra', rollNo: 2, classId: 'c6', gender: 'Female', dob: '2013-08-02', guardian: 'Nadia Zahra', parentId: 'p2', phone: '0301-9000002', address: 'Karachi', status: 'Active', studentId: 'EV-2025-0002' },
      { id: 'st3', name: 'Usman Tariq', rollNo: 1, classId: 'c7', gender: 'Male', dob: '2012-01-22', guardian: 'Tariq Mehmood', parentId: 'p1', phone: '0302-9000003', address: 'Islamabad', status: 'Active', studentId: 'EV-2025-0003' },
      { id: 'st4', name: 'Zainab Malik', rollNo: 2, classId: 'c7', gender: 'Female', dob: '2012-06-18', guardian: 'Sohail Malik', parentId: 'p3', phone: '0303-9000004', address: 'Lahore', status: 'Active', studentId: 'EV-2025-0004' },
      { id: 'st5', name: 'Ali Raza', rollNo: 1, classId: 'c9', gender: 'Male', dob: '2010-11-30', guardian: 'Raza Khan', parentId: 'p3', phone: '0304-9000005', address: 'Faisalabad', status: 'Active', studentId: 'EV-2025-0005', routeId: 'r1' },
      { id: 'st6', name: 'Maryam Noor', rollNo: 3, classId: 'c8', gender: 'Female', dob: '2011-03-09', guardian: 'Noor Ahmed', parentId: 'p2', phone: '0305-9000006', address: 'Multan', status: 'Suspended', studentId: 'EV-2025-0006' },
    ];
    const parents = [
      { id: 'p1', name: 'Tariq Ali', email: 'parent1@eduverse.pk', phone: '0300-9000001', childIds: ['st1', 'st3'] },
      { id: 'p2', name: 'Nadia Zahra', email: 'parent2@eduverse.pk', phone: '0301-9000002', childIds: ['st2', 'st6'] },
      { id: 'p3', name: 'Sohail Malik', email: 'parent3@eduverse.pk', phone: '0303-9000004', childIds: ['st4', 'st5'] },
    ];
    const users = [
      { id: 'u1', name: 'School Admin', email: 'admin@eduverse.pk', password: 'admin123', role: 'admin' },
      { id: 'u2', name: 'Ayesha Khan', email: 'teacher@eduverse.pk', password: 'teacher123', role: 'teacher', refId: 't1' },
      { id: 'u3', name: 'Hamza Ali', email: 'student@eduverse.pk', password: 'student123', role: 'student', refId: 'st1' },
      { id: 'u4', name: 'Tariq Ali', email: 'parent@eduverse.pk', password: 'parent123', role: 'parent', refId: 'p1' },
      { id: 'u5', name: 'Accounts Office', email: 'accounts@eduverse.pk', password: 'accounts123', role: 'accountant' },
    ];
    const attendance = [];
    const statuses = ['Present', 'Present', 'Present', 'Late', 'Absent'];
    for (let d = 0; d < 5; d++) {
      const date = new Date(); date.setDate(date.getDate() - d);
      const iso = date.toISOString().slice(0, 10);
      students.forEach((s, i) => attendance.push({ id: ID(), studentId: s.id, date: iso, status: statuses[(i + d) % statuses.length], subjectId: null }));
    }
    const fees = [
      { id: 'f1', title: 'Monthly Tuition', amount: 4500, classId: 'c6', category: 'Tuition' },
      { id: 'f2', title: 'Monthly Tuition', amount: 5000, classId: 'c7', category: 'Tuition' },
      { id: 'f3', title: 'Monthly Tuition', amount: 5500, classId: 'c9', category: 'Tuition' },
      { id: 'f4', title: 'Lab Fee', amount: 1200, classId: null, category: 'Laboratory' },
      { id: 'f5', title: 'Transport Fee', amount: 2500, classId: null, category: 'Transport' },
    ];
    const invoices = students.map((s, i) => ({
      id: 'inv' + (i + 1), no: 'INV-' + (1001 + i), studentId: s.id, title: 'Monthly Tuition – ' + monthName(),
      amount: 4500 + (i % 3) * 500, discount: i === 2 ? 500 : 0, paid: i % 2 === 0 ? 4500 + (i % 3) * 500 : 1500,
      dueDate: daysFromNow(i % 2 === 0 ? -10 : 7), status: i % 2 === 0 ? 'Paid' : 'Partial',
    }));
    invoices.push({ id: 'inv99', no: 'INV-1099', studentId: 'st5', title: 'Lab Fee', amount: 1200, discount: 0, paid: 0, dueDate: daysFromNow(-5), status: 'Overdue' });
    const payments = invoices.filter(i => i.paid > 0).map((i, k) => ({ id: 'pay' + k, invoiceId: i.id, studentId: i.studentId, amount: i.paid, method: ['Cash', 'Bank Transfer', 'Online'][k % 3], date: today(), receipt: 'RCP-' + (5001 + k) }));
    const expenses = [
      { id: 'e1', title: 'Electricity bill', category: 'Utilities', amount: 48000, date: daysFromNow(-3) },
      { id: 'e2', title: 'Lab chemicals', category: 'Laboratory', amount: 22500, date: daysFromNow(-6) },
      { id: 'e3', title: 'Stationery', category: 'Office', amount: 9800, date: daysFromNow(-9) },
    ];
    const exams = [
      { id: 'x1', name: 'Mid-Term 2025', type: 'Midterm', date: daysFromNow(12), classId: 'c6', totalMarks: 100 },
      { id: 'x2', name: 'Monthly Test', type: 'Monthly', date: daysFromNow(4), classId: 'c7', totalMarks: 50 },
    ];
    const results = [
      { id: 'r1', examId: 'x1', studentId: 'st1', subjectId: 's1', obtained: 82, total: 100 },
      { id: 'r2', examId: 'x1', studentId: 'st1', subjectId: 's2', obtained: 74, total: 100 },
      { id: 'r3', examId: 'x1', studentId: 'st2', subjectId: 's1', obtained: 91, total: 100 },
      { id: 'r4', examId: 'x1', studentId: 'st2', subjectId: 's2', obtained: 88, total: 100 },
      { id: 'r5', examId: 'x2', studentId: 'st3', subjectId: 's3', obtained: 41, total: 50 },
      { id: 'r6', examId: 'x2', studentId: 'st4', subjectId: 's4', obtained: 37, total: 50 },
    ];
    const timetable = [
      { id: 'tt1', classId: 'c6', day: 'Mon', period: 1, time: '08:00–08:45', subjectId: 's1', room: 'R-101' },
      { id: 'tt2', classId: 'c6', day: 'Mon', period: 2, time: '08:45–09:30', subjectId: 's2', room: 'R-101' },
      { id: 'tt3', classId: 'c6', day: 'Tue', period: 1, time: '08:00–08:45', subjectId: 's2', room: 'R-101' },
      { id: 'tt4', classId: 'c7', day: 'Mon', period: 3, time: '09:45–10:30', subjectId: 's3', room: 'Lab-1' },
    ];
    const announcements = [
      { id: 'a1', title: 'Mid-Term exams begin next week', body: 'Please check the examination schedule in your portal.', audience: 'All', date: today(), author: 'School Admin' },
      { id: 'a2', title: 'Fee submission deadline', body: 'Monthly fees are due by the 10th. Late charges apply after that.', audience: 'Parents', date: daysFromNow(-2), author: 'Accounts Office' },
      { id: 'a3', title: 'Annual sports day', body: 'Sports day is scheduled for the 3rd week. Registrations are open.', audience: 'Students', date: daysFromNow(-4), author: 'School Admin' },
    ];
    const admissions = [
      { id: 'ad1', applicant: 'Hira Javed', classApplied: 'Class 6', guardian: 'Javed Iqbal', phone: '0308-1234567', status: 'Pending', date: daysFromNow(-1) },
      { id: 'ad2', applicant: 'Saad Mirza', classApplied: 'Class 9', guardian: 'Mirza Ali', phone: '0309-7654321', status: 'Approved', date: daysFromNow(-3) },
    ];
    const books = [
      { id: 'b1', title: 'Concepts of Physics', author: 'H.C. Verma', isbn: '978-8177091878', category: 'Science', copies: 4, available: 3 },
      { id: 'b2', title: 'English Grammar in Use', author: 'Raymond Murphy', isbn: '978-0521189392', category: 'Languages', copies: 3, available: 1 },
      { id: 'b3', title: 'Pakistan Studies', author: 'Sang-e-Meel', isbn: '978-9691234561', category: 'Social', copies: 5, available: 5 },
    ];
    /* Library loans: used by the Issue/Return workflow on the Library page. */
    const issues = [
      { id: 'i1', bookId: 'b2', studentId: 'st1', issued: daysFromNow(-5), due: daysFromNow(9), returned: false },
      { id: 'i2', bookId: 'b1', studentId: 'st3', issued: daysFromNow(-20), due: daysFromNow(-6), returned: false },
      { id: 'i3', bookId: 'b3', studentId: 'st2', issued: daysFromNow(-30), due: daysFromNow(-16), returned: true, returnedOn: daysFromNow(-15) },
    ];
    /* Transport routes: used by the Transport page. */
    const routes = [
      { id: 'r1', name: 'Route A – Model Town', vehicle: 'LEA-4521', driver: 'Rashid Mehmood', phone: '0300-5550001', stops: 'Model Town, Kalma Chowk, Main Boulevard', capacity: 30, fee: 2500 },
      { id: 'r2', name: 'Route B – Gulberg', vehicle: 'LEA-7834', driver: 'Kamran Aslam', phone: '0300-5550002', stops: 'Gulberg III, Liberty, Main Market', capacity: 25, fee: 2800 },
    ];
    /* Question bank: used by the Questions page (teachers and admins). */
    const questions = [
      { id: 'q1', text: 'What is the value of 7 × 8?', type: 'Multiple choice', options: ['54', '56', '58', '64'], correct: '56', marks: 2, subjectId: 's1', classId: 'c6', topic: 'Multiplication', difficulty: 'Easy', createdAt: daysFromNow(-3) },
      { id: 'q2', text: 'The plural of "child" is ___.', type: 'Short answer', options: [], correct: 'children', marks: 1, subjectId: 's2', classId: 'c6', topic: 'Grammar', difficulty: 'Easy', createdAt: daysFromNow(-2) },
      { id: 'q3', text: 'Water boils at 100 degrees Celsius at sea level.', type: 'True / False', options: ['True', 'False'], correct: 'True', marks: 1, subjectId: 's3', classId: 'c7', topic: 'States of matter', difficulty: 'Easy', createdAt: daysFromNow(-2) },
      { id: 'q4', text: 'Solve for x: 3x + 6 = 21.', type: 'Short answer', options: [], correct: 'x = 5', marks: 3, subjectId: 's1', classId: 'c7', topic: 'Algebra', difficulty: 'Medium', createdAt: daysFromNow(-1) },
      { id: 'q5', text: 'Which data structure works on First In, First Out (FIFO)?', type: 'Multiple choice', options: ['Stack', 'Queue', 'Tree', 'Graph'], correct: 'Queue', marks: 2, subjectId: 's5', classId: 'c9', topic: 'Data structures', difficulty: 'Medium', createdAt: daysFromNow(-1) },
      { id: 'q6', text: 'Write the Urdu meaning of the word "knowledge".', type: 'Short answer', options: [], correct: 'علم', marks: 2, subjectId: 's4', classId: 'c7', topic: 'Vocabulary', difficulty: 'Medium', createdAt: today() },
    ];
    const notifications = [
      { id: 'n1', text: 'Mid-Term exam schedule published', read: false, date: today() },
      { id: 'n2', text: 'Fee reminder: 1 invoice overdue', read: false, date: today() },
      { id: 'n3', text: 'New announcement: Annual sports day', read: true, date: daysFromNow(-4) },
    ];
    return {
      classes, subjects, teachers, students, parents, users, attendance, fees, invoices, payments,
      expenses, exams, results, timetable, announcements, admissions, books, issues, routes, questions, notifications,
      school: { name: 'EDUVERSE Model School', currency: 'PKR', year: '2025–2026', theme: 'light' },
      session: null, version: 1,
    };
  }

  let state = null;
  function load() {
    try { state = JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { state = null; }
    if (!state) { state = seed(); save(); return state; }
    /* Migration: fill collections added after an older save (keeps existing user data intact). */
    const fresh = seed();
    ['issues', 'routes', 'questions'].forEach(c => {
      if (!Array.isArray(state[c])) { state[c] = fresh[c]; }
    });
    save();
    return state;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage full */ } }
  function get() { return state || load(); }

  const store = {
    get, save,
    all(collection) { return get()[collection] || []; },
    byId(collection, id) { return this.all(collection).find(x => x.id === id) || null; },
    add(collection, item) {
      const row = Object.assign({ id: ID() }, item);
      get()[collection] = [...this.all(collection), row]; save(); return row;
    },
    update(collection, id, patch) {
      get()[collection] = this.all(collection).map(x => x.id === id ? Object.assign({}, x, patch) : x);
      save(); return this.byId(collection, id);
    },
    remove(collection, id) {
      get()[collection] = this.all(collection).filter(x => x.id !== id); save();
    },
    reset() { localStorage.removeItem(KEY); state = null; load(); },
    nextRoll(classId) {
      const rolls = this.all('students').filter(s => s.classId === classId).map(s => s.rollNo);
      return (rolls.length ? Math.max(...rolls) : 0) + 1;
    },
    nextStudentId() {
      const n = this.all('students').length + 1;
      return 'EV-' + new Date().getFullYear() + '-' + String(n).padStart(4, '0');
    },
    /* Invoice numbers: INV-1001, INV-1002… derived from the highest existing number so deletions never cause duplicates. */
    nextInvoiceNo() {
      const nums = this.all('invoices').map(i => parseInt(String(i.no).replace(/\D/g, ''), 10)).filter(n => !isNaN(n));
      return 'INV-' + ((nums.length ? Math.max(...nums) : 1000) + 1);
    },
    /* Receipt numbers: RCP-5001, RCP-5002… derived from the highest existing receipt. */
    nextReceiptNo() {
      const nums = this.all('payments').map(p => parseInt(String(p.receipt).replace(/\D/g, ''), 10)).filter(n => !isNaN(n));
      return 'RCP-' + ((nums.length ? Math.max(...nums) : 5000) + 1);
    },
  };

  const helpers = {
    id: ID, today, daysFromNow, monthName,
    money(n) { return 'PKR ' + Number(n || 0).toLocaleString('en-PK'); },
    initials(name) { return (name || '?').split(' ').map(p => p[0]).slice(0, 2).join('').toUpperCase(); },
    className(id) { const c = store.byId('classes', id); return c ? c.name + ' – ' + c.section : '—'; },
    subjectName(id) { const s = store.byId('subjects', id); return s ? s.name : '—'; },
    teacherName(id) { const t = store.byId('teachers', id); return t ? t.name : '—'; },
    studentName(id) { const s = store.byId('students', id); return s ? s.name : '—'; },
    invoiceBalance(inv) { return Math.max(0, inv.amount - (inv.discount || 0) - inv.paid); },
    pct(part, whole) { return whole ? Math.round((part / whole) * 100) : 0; },
  };

  window.EV = Object.assign(window.EV || {}, { store, h: helpers, KEY });
})();