(function () {
  // Each password field has its own show/hide button.
  document.querySelectorAll('[data-toggle]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var input = document.getElementById(btn.getAttribute('data-toggle'));
      var show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.innerHTML = window.KIcons.svg(show ? 'eyeoff' : 'eye');
      btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    });
  });

  function setMsg(el, text, kind) {
    el.textContent = text || '';
    el.className = 'form-msg' + (text ? ' show ' + (kind || '') : '');
  }

  function shake(form) {
    form.classList.remove('shake');
    void form.offsetWidth;
    form.classList.add('shake');
  }

  function busy(btn, on, label) {
    if (on) {
      btn.dataset.label = btn.textContent;
      btn.disabled = true;
      btn.innerHTML = '<span class="spin"></span>' + (label || 'Please wait');
    } else {
      btn.disabled = false;
      btn.classList.remove('done');
      btn.textContent = btn.dataset.label || btn.textContent;
    }
  }

  function post(url, body) {
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(body)
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        return { ok: res.ok, status: res.status, data: data };
      });
    });
  }

  function success(btn, msgEl, text) {
    btn.disabled = true;
    btn.classList.add('done');
    btn.innerHTML = '&#10003; SUCCESS';
    setMsg(msgEl, text, 'ok');
    setTimeout(function () { window.location.replace('/'); }, 700);
  }

  var loginForm = document.getElementById('loginForm');
  var loginMsg = document.getElementById('loginMsg');
  loginForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var btn = loginForm.querySelector('.main-btn');
    var username = document.getElementById('loginUser').value.trim();
    var password = document.getElementById('loginPassword').value;
    if (!username || !password) {
      setMsg(loginMsg, 'Enter your username and password.', 'error');
      return shake(loginForm);
    }
    setMsg(loginMsg, '');
    busy(btn, true, 'Signing in');
    post('/api/auth/login', {
      username: username,
      password: password,
      remember: document.getElementById('remember').checked
    }).then(function (r) {
      if (r.ok) return success(btn, loginMsg, 'Welcome back!');
      busy(btn, false);
      setMsg(loginMsg, r.data.error || 'Could not sign in.', 'error');
      shake(loginForm);
    }).catch(function () {
      busy(btn, false);
      setMsg(loginMsg, 'Cannot reach the dashboard server.', 'error');
      shake(loginForm);
    });
  });

  // Bot name + logo (public endpoint), and a clear message while no password is set.
  fetch('/api/public', { credentials: 'same-origin' })
    .then(function (r) { return r.json(); })
    .then(function (p) {
      if (p.botName) {
        document.getElementById('botName').textContent = p.botName;
        document.title = p.botName + ' | Sign in';
      }
      if (p.logo) document.getElementById('botLogo').src = p.logo;
      if (!p.configured) {
        setMsg(loginMsg, 'Password is not set yet. Open config.json and set dashboard.password, then restart the bot.', 'error');
      }
    }).catch(function () { /* the form still works */ });
})();
