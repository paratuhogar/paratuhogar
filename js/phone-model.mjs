function valid(model) {
  return /^[\p{L}\d .()+_/-]{2,64}$/u.test(model) && /\p{L}/u.test(model)
    && !/\d{10}|^(?:android(?: [\d.]+)?|mobile|iphone|linux|unknown|desconocido|generic|smartphone|phone)$/i.test(model);
}

export async function detectModel(nav) {
  try {
    const {model} = await nav.userAgentData.getHighEntropyValues(['model']);
    if (model && valid(model.trim())) return model.trim();
  } catch {}
  const model = nav.userAgent.match(/Android[^)]*;\s*([^;()]+?)\s+Build\//i)?.[1].trim();
  return model && valid(model) ? model : '';
}

export async function registerPhone(current, save, remember) {
  const model = await detectModel(navigator);
  if (!current()) return;
  if (model) {
    if (await save(model,'auto')) remember('saved');
    return;
  }

  const form = document.createElement('form');
  form.style.cssText = 'grid-column:1/-1;padding:16px;border:1px solid #bcd3ef;border-radius:16px;background:#eff6ff;color:#102a47;font-size:14px';
  form.innerHTML = `
    <label style="font-weight:800;font-size:17px" for="pth-phone-model">¿Qué modelo de teléfono usas?</label>
    <p style="margin:6px 0 12px">Para mejorar ParaTuHogar en tu móvil, guardaremos el modelo en tu cuenta. Puedes verlo en Ajustes, en la información del teléfono.</p>
    <input id="pth-phone-model" required maxlength="64" autocomplete="off" placeholder="Ej. Redmi Note 12 o iPhone 13"
      style="width:100%;padding:10px;border:1px solid #7894b8;border-radius:10px;background:white;color:#102a47;font-size:16px">
    <p role="status" style="color:#982626;margin:8px 0"></p>
    <button style="background:#1559ac;color:white;border-radius:10px;padding:12px 20px;font-weight:bold">Guardar</button>
    <button type="button" style="padding:12px 16px;font-weight:bold">Ahora no</button>`;
  const [input, submit, later] = form.elements;
  const status = form.querySelector('[role=status]');
  const close = () => {
    form.remove();
    window.removeEventListener('pth:session-changed',close);
  };
  window.addEventListener('pth:session-changed',close);
  later.onclick = () => {
    remember(String(Date.now()+7*86400000));
    close();
  };
  form.onsubmit = async event => {
    event.preventDefault();
    if (!current() || submit.disabled) return;
    const value = input.value.trim().replace(/\s+/g,' ');
    if (!valid(value)) {
      status.textContent = 'Escribe el modelo completo, sin incluir tu número de teléfono.';
      return;
    }
    submit.disabled = later.disabled = input.disabled = true;
    status.textContent = 'Guardando…';
    try {
      if (await save(value,'manual')) {
        remember('saved');
        close();
        return;
      }
    } catch {}
    status.textContent = 'No se pudo guardar. Vuelve a intentarlo cuando tengas conexión.';
    submit.disabled = later.disabled = input.disabled = false;
  };
  document.getElementById('gestor-home').prepend(form);
}
