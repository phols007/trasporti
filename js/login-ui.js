// js/login-ui.js
import { list } from './store.js';
import { authenticate } from './auth.js';

function chrome(display) {
  const s = document.getElementById('sidebar'); const m = document.querySelector('.main');
  if (s) s.style.display = display; if (m) m.style.display = display;
}

export function showLogin(onSuccess) {
  chrome('none');
  document.getElementById('login-overlay')?.remove();
  const ov = document.createElement('div');
  ov.id = 'login-overlay'; ov.className = 'login-overlay';
  ov.innerHTML = `<form class="login-box">
    <img src="assets/logo.svg" alt="Trasporto Rifiuti" class="login-logo">
    <label><span>Utente</span><input name="u" autocomplete="username" autofocus></label>
    <label><span>Password</span><input name="p" type="password" autocomplete="current-password"></label>
    <div class="login-err" hidden></div>
    <button class="btn btn-primary" type="submit">Accedi</button>
  </form>`;
  document.body.append(ov);
  ov.querySelector('form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const u = ov.querySelector('[name="u"]').value;
    const p = ov.querySelector('[name="p"]').value;
    const utente = authenticate(list('utenti'), u, p);
    if (!utente) {
      const er = ov.querySelector('.login-err'); er.hidden = false; er.textContent = 'Credenziali non valide';
      return;
    }
    ov.remove(); chrome(''); onSuccess(utente);
  });
}
