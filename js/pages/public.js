/* Public pages: landing, features, about, contact. Rendered into #public-main. */
(function () {
  const { ui } = window.EV;
  const { esc } = ui;

  const features = [
    ['🎓', 'Student Information', 'Admissions, profiles, guardians, documents and class placement in one place.'],
    ['🗓️', 'Attendance & Timetable', 'Daily attendance, conflict-free timetables and instant parent alerts.'],
    ['📝', 'Exams & Results', 'Configurable grading, merit positions and report cards you can print.'],
    ['💳', 'Fees & Accounting', 'Invoices, discounts, receipts, expenses and defaulter reports in PKR.'],
    ['👩‍🏫', 'Teacher & HR Tools', 'Assignments, workload, leave requests and staff records.'],
    ['📚', 'Library & Transport', 'Book issue and return, routes, vehicles and student transport.'],
  ];

  const views = {
    home() {
      return `
      <section class="hero">
        <div>
          <p class="pill purple">Built for Pakistani schools · PKR · اردو & English</p>
          <h1 class="mt">Run your entire school in <span>one intelligent platform</span></h1>
          <p class="lead">EDUVERSE brings admissions, attendance, exams, fees, HR and parent communication together, with role-based dashboards for every person in your school.</p>
          <div class="gap-row mt">
            <a href="#/register" class="btn btn-primary">Start free trial</a>
            <a href="#/login" class="btn btn-outline">Try the live demo</a>
          </div>
        </div>
        <div class="hero-art">
          <p class="small" style="opacity:.8">Today at a glance</p>
          <div class="grid grid-2" style="grid-template-columns:1fr 1fr">
            <div class="card" style="background:rgba(255,255,255,.08);border:0;color:#fff"><div class="small">Attendance</div><h2>94%</h2></div>
            <div class="card" style="background:rgba(255,255,255,.08);border:0;color:#fff"><div class="small">Fees collected</div><h2>PKR 1.2M</h2></div>
            <div class="card" style="background:rgba(255,255,255,.08);border:0;color:#fff"><div class="small">Students</div><h2>1,248</h2></div>
            <div class="card" style="background:rgba(255,255,255,.08);border:0;color:#fff"><div class="small">Exams this week</div><h2>4</h2></div>
          </div>
        </div>
      </section>
      <section class="section">
        <h2>Everything your school needs</h2>
        <p class="sub">Modules that talk to each other, so data is entered once and used everywhere.</p>
        <div class="grid grid-4">${features.map(f => `
          <div class="card feature-card"><span class="icon-chip">${f[0]}</span><h3>${esc(f[1])}</h3><p class="muted small">${esc(f[2])}</p></div>`).join('')}
        </div>
      </section>
      <section class="section">
        <h2>Simple pricing</h2>
        <p class="sub">Pay per school. Upgrade anytime.</p>
        <div class="plans">
          <div class="card plan"><h3>Starter</h3><p class="price">PKR 15,000<span class="small muted">/mo</span></p><p class="muted small">Up to 300 students · core modules</p></div>
          <div class="card plan featured"><h3>Growth</h3><p class="price">PKR 35,000<span class="small muted">/mo</span></p><p class="muted small">Up to 1,500 students · LMS, HR & payroll</p></div>
          <div class="card plan"><h3>Enterprise</h3><p class="price">Custom</p><p class="muted small">Multi-campus · dedicated support</p></div>
        </div>
      </section>`;
    },
    features() {
      return `<section class="section"><h1>Features</h1><p class="sub">Explore what EDUVERSE does for every role.</p>
        <div class="grid grid-2">${features.map(f => `<div class="card feature-card"><span class="icon-chip">${f[0]}</span><h3>${esc(f[1])}</h3><p class="muted">${esc(f[2])}</p></div>`).join('')}</div></section>`;
    },
    about() {
      return `<section class="section" style="max-width:820px;margin:auto"><h1>About EDUVERSE</h1>
        <p class="lead">We build education software that is simple for teachers, transparent for parents and reliable for administrators. EDUVERSE is designed around how schools in Pakistan actually work: PKR fees, bilingual notices and offline-friendly workflows.</p>
        <div class="card mt"><h3>Our principles</h3><ul><li>Privacy first: parents see only their verified children.</li><li>Human oversight: AI assists, people decide.</li><li>Clear audit trails for every financial change.</li></ul></div></section>`;
    },
    contact() {
      return `<section class="section" style="max-width:640px;margin:auto"><h1>Contact us</h1><p class="sub">We usually reply within one working day.</p>
        <form class="card" id="contact-form" novalidate>
          <div class="field"><label for="c-name">Name *</label><input id="c-name" name="name" required /><span class="field-error" data-err="name"></span></div>
          <div class="field"><label for="c-email">Email *</label><input id="c-email" name="email" type="email" required /><span class="field-error" data-err="email"></span></div>
          <div class="field"><label for="c-msg">Message *</label><textarea id="c-msg" name="message" required></textarea><span class="field-error" data-err="message"></span></div>
          <button class="btn btn-primary" type="submit">Send message</button>
        </form></section>`;
    },
  };

  function render(route) {
    const main = document.getElementById('public-main');
    const name = route === '' ? 'home' : route;
    const page = views[name] || views.home;
    main.innerHTML = page();
    if (name === 'contact') {
      document.getElementById('contact-form').addEventListener('submit', e => {
        e.preventDefault();
        const f = e.target;
        const fields = [
          { name: 'name', label: 'Name', required: true },
          { name: 'email', label: 'Email', required: true, type: 'email' },
          { name: 'message', label: 'Message', required: true },
        ];
        const r = ui.readForm(f, fields);
        if (r.ok) { f.reset(); ui.toast('Thanks! We will contact you soon.', 'success'); }
      });
    }
  }

  window.EV = Object.assign(window.EV, { publicPages: { render } });
})();