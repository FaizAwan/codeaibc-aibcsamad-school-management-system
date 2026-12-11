/* Authentication: login, registration, forgot/reset password, logout.
   Sessions live on store.session so the app shell and dashboards can read the current user. */
(function () {
  const { store, h } = window.EV;
  const { ui } = window.EV;
  const { esc } = ui;

  const ROLE_LABELS = {
    admin: 'School Administrator',
    teacher: 'Teacher',
    student: 'Student',
    parent: 'Parent / Guardian',
    accountant: 'Accountant',
  };

  function currentUser() {
    const s = store.get().session;
    if (!s) return null;
    const user = store.byId('users', s.userId);
    return user || null;
  }

  function login(email, password) {
    const user = store.all('users').find(u => u.email.toLowerCase() === String(email).trim().toLowerCase());
    if (!user || user.password !== password) {
      return { ok: false, error: 'Incorrect email or password.' };
    }
    if (user.locked) {
      return { ok: false, error: 'This account is suspended. Contact the school office.' };
    }
    store.get().session = { userId: user.id, role: user.role, since: new Date().toISOString() };
    store.save();
    return { ok: true, user };
  }

  function logout() {
    store.get().session = null;
    store.save();
  }

  function register(data) {
    const exists = store.all('users').some(u => u.email.toLowerCase() === data.email.toLowerCase());
    if (exists) return { ok: false, error: 'An account with this email already exists.' };
    const user = store.add('users', {
      name: data.name,
      email: data.email,
      password: data.password,
      role: 'parent',
      refId: null,
      verified: false,
    });
    store.get().session = { userId: user.id, role: user.role, since: new Date().toISOString() };
    store.save();
    return { ok: true, user };
  }

  /* No mail server in the static preview: the reset code is shown in a toast. */
  let pendingReset = null;
  function requestReset(email) {
    const user = store.all('users').find(u => u.email.toLowerCase() === String(email).trim().toLowerCase());
    if (!user) return { ok: false, error: 'No account found for that email.' };
    const code = String(Math.floor(100000 + Math.random() * 900000));
    pendingReset = { userId: user.id, code, expires: Date.now() + 10 * 60 * 1000 };
    return { ok: true, code };
  }
  function resetPassword(code, newPassword) {
    if (!pendingReset || Date.now() > pendingReset.expires) {
      return { ok: false, error: 'The code has expired. Request a new one.' };
    }
    if (pendingReset.code !== String(code).trim()) {
      return { ok: false, error: 'The code is incorrect.' };
    }
    store.update('users', pendingReset.userId, { password: newPassword });
    pendingReset = null;
    return { ok: true };
  }

  function homeRoute(role) {
    return { admin: '#/dashboard', teacher: '#/dashboard', student: '#/dashboard', parent: '#/dashboard', accountant: '#/dashboard' }[role] || '#/dashboard';
  }

  /* ---------- Views ---------- */
  const card = document.getElementById('auth-card');

  function brandHTML() {
    return `<a href="#/" class="brand" style="margin-bottom:1rem">
      <span class="brand-mark">E</span><span class="brand-name">EDUVERSE</span></a>`;
  }

  function loginView() {
    card.innerHTML = `
      ${brandHTML()}
      <h2>Welcome back</h2>
      <p class="muted small">Sign in to continue to your dashboard.</p>
      <div id="auth-error"></div>
      <form id="login-form" novalidate class="mt">
        <div class="field"><label for="l-email">Email *</label><input id="l-email" name="email" type="email" required autocomplete="username" /><span class="field-error" data-err="email"></span></div>
        <div class="field"><label for="l-pass">Password *</label><input id="l-pass" name="password" type="password" required autocomplete="current-password" /><span class="field-error" data-err="password"></span></div>
        <button class="btn btn-primary btn-block" type="submit">Log in</button>
      </form>
      <div class="gap-row small mt" style="justify-content:space-between">
        <a href="#/forgot">Forgot password?</a>
        <a href="#/register">Create an account</a>
      </div>
      <div class="demo-box">
        <strong>Demo accounts</strong> (click to fill)<br/>
        <button class="btn btn-sm btn-outline" data-demo="admin@eduverse.pk|admin123">Admin</button>
        <button class="btn btn-sm btn-outline" data-demo="teacher@eduverse.pk|teacher123">Teacher</button>
        <button class="btn btn-sm btn-outline" data-demo="student@eduverse.pk|student123">Student</button>
        <button class="btn btn-sm btn-outline" data-demo="parent@eduverse.pk|parent123">Parent</button>
        <button class="btn btn-sm btn-outline" data-demo="accounts@eduverse.pk|accounts123">Accountant</button>
      </div>`;

    card.querySelectorAll('[data-demo]').forEach(b => b.addEventListener('click', () => {
      const [e, p] = b.dataset.demo.split('|');
      card.querySelector('#l-email').value = e;
      card.querySelector('#l-pass').value = p;
    }));

    card.querySelector('#login-form').addEventListener('submit', ev => {
      ev.preventDefault();
      const form = ev.target;
      const r = ui.readForm(form, [
        { name: 'email', label: 'Email', required: true, type: 'email' },
        { name: 'password', label: 'Password', required: true },
      ]);
      if (!r.ok) return;
      const res = login(r.data.email, r.data.password);
      if (!res.ok) {
        card.querySelector('#auth-error').innerHTML = `<div class="error-banner">${esc(res.error)}</div>`;
        return;
      }
      ui.toast('Welcome back, ' + res.user.name + '!', 'success');
      window.location.hash = homeRoute(res.user.role);
    });
  }

  function registerView() {
    card.innerHTML = `
      ${brandHTML()}
      <h2>Create your account</h2>
      <p class="muted small">Parents and guardians can self-register. Staff accounts are created by the school office.</p>
      <form id="reg-form" novalidate class="mt">
        <div class="field"><label for="r-name">Full name *</label><input id="r-name" name="name" required /><span class="field-error" data-err="name"></span></div>
        <div class="field"><label for="r-email">Email *</label><input id="r-email" name="email" type="email" required /><span class="field-error" data-err="email"></span></div>
        <div class="field"><label for="r-pass">Password * (min 6 characters)</label><input id="r-pass" name="password" type="password" required /><span class="field-error" data-err="password"></span></div>
        <div class="field"><label for="r-confirm">Confirm password *</label><input id="r-confirm" name="confirm" type="password" required /><span class="field-error" data-err="confirm"></span></div>
        <label class="small gap-row" style="margin-bottom:1rem"><input type="checkbox" name="terms" style="width:auto" /> I agree to the terms and privacy policy</label>
        <span class="field-error" data-err="terms"></span>
        <button class="btn btn-primary btn-block mt" type="submit">Create account</button>
      </form>
      <p class="small mt">Already registered? <a href="#/login">Log in</a></p>`;

    card.querySelector('#reg-form').addEventListener('submit', ev => {
      ev.preventDefault();
      const form = ev.target;
      const r = ui.readForm(form, [
        { name: 'name', label: 'Full name', required: true },
        { name: 'email', label: 'Email', required: true, type: 'email' },
        { name: 'password', label: 'Password', required: true },
        { name: 'confirm', label: 'Confirm password', required: true },
      ]);
      let ok = r.ok;
      const termsErr = form.querySelector('[data-err="terms"]');
      const confirmErr = form.querySelector('[data-err="confirm"]');
      const passErr = form.querySelector('[data-err="password"]');
      if (r.data.password && r.data.password.length < 6) { passErr.textContent = 'Use at least 6 characters'; ok = false; }
      if (r.data.password !== r.data.confirm) { confirmErr.textContent = 'Passwords do not match'; ok = false; }
      if (!form.elements.terms.checked) { termsErr.textContent = 'Please accept the terms'; ok = false; } else termsErr.textContent = '';
      if (!ok) return;
      const res = register(r.data);
      if (!res.ok) { ui.toast(res.error, 'danger'); return; }
      ui.toast('Account created. Welcome to EDUVERSE!', 'success');
      window.location.hash = homeRoute(res.user.role);
    });
  }

  function forgotView() {
    card.innerHTML = `
      ${brandHTML()}
      <h2>Reset password</h2>
      <p class="muted small">Enter your account email. We will send a 6-digit code (shown here in demo mode).</p>
      <form id="forgot-form" novalidate class="mt">
        <div class="field"><label for="fp-email">Email *</label><input id="fp-email" name="email" type="email" required /><span class="field-error" data-err="email"></span></div>
        <button class="btn btn-primary btn-block" type="submit">Send code</button>
      </form>
      <div id="reset-step"></div>
      <p class="small mt"><a href="#/login">Back to login</a></p>`;

    card.querySelector('#forgot-form').addEventListener('submit', ev => {
      ev.preventDefault();
      const r = ui.readForm(ev.target, [{ name: 'email', label: 'Email', required: true, type: 'email' }]);
      if (!r.ok) return;
      const res = requestReset(r.data.email);
      if (!res.ok) { ui.toast(res.error, 'danger'); return; }
      ui.toast('Demo code: ' + res.code, 'warning');
      card.querySelector('#reset-step').innerHTML = `
        <form id="reset-form" novalidate class="mt">
          <div class="field"><label for="rp-code">6-digit code *</label><input id="rp-code" name="code" required maxlength="6" /><span class="field-error" data-err="code"></span></div>
          <div class="field"><label for="rp-pass">New password *</label><input id="rp-pass" name="password" type="password" required /><span class="field-error" data-err="password"></span></div>
          <button class="btn btn-success btn-block" type="submit">Update password</button>
        </form>`;
      card.querySelector('#reset-form').addEventListener('submit', e2 => {
        e2.preventDefault();
        const rr = ui.readForm(e2.target, [
          { name: 'code', label: 'Code', required: true },
          { name: 'password', label: 'New password', required: true },
        ]);
        if (!rr.ok) return;
        const out = resetPassword(rr.data.code, rr.data.password);
        if (!out.ok) { ui.toast(out.error, 'danger'); return; }
        ui.toast('Password updated. Please log in.', 'success');
        window.location.hash = '#/login';
      });
    });
  }

  /* Public API used by app.js */
  window.EV = Object.assign(window.EV, {
    auth: {
      ROLE_LABELS, currentUser, login, logout, register, requestReset, resetPassword, homeRoute,
      renderLogin: loginView, renderRegister: registerView, renderForgot: forgotView,
    },
  });
})();