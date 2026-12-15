(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const brl = (n) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n).replace(/ /g, ' ');
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

  let menu = { products: [], settings: {} };
  let cart = load('dd_cart', []);            // [{pid, sid, qty}]
  let form = load('dd_form', {});            // dados do cliente
  let sel = null;                            // produto aberto {p, sid, qty}
  let lastUrl = '';

  const fmtDate = (iso, long) => {
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const wd = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][dt.getDay()];
    const dm = String(d).padStart(2, '0') + '/' + String(m).padStart(2, '0');
    return long ? `${wd}., ${dm}` : dm;
  };
  const todayIso = () => { const t = new Date(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
  const imgSrc = (p) => esc(String(p.image).replace(/^\//, ''));
  const sizeOk = (z) => !z.soldOut;
  const prodOk = (p) => !p.soldOut && p.sizes.some(sizeOk);
  const find = (pid, sid) => {
    const p = menu.products.find((x) => x.id === pid);
    const z = p && p.sizes.find((x) => x.id === sid);
    return p && z ? { p, z } : null;
  };

  // ---------- toast ----------
  function toast(msg) {
    const t = document.createElement('div');
    t.className = 'toast'; t.textContent = msg; t.setAttribute('role', 'status');
    document.body.append(t); setTimeout(() => t.remove(), 3200);
  }

  // ---------- cardápio ----------
  function renderMenu() {
    const s = menu.settings;
    const seal = $('#seal');
    if (s.deadline) { seal.hidden = false; seal.innerHTML = `Encomendas até <b>${fmtDate(s.deadline)}</b>`; $('#faq-prazo').textContent = `Aceitamos encomendas até ${fmtDate(s.deadline)}. Depois disso, as vagas encerram.`; }
    else seal.hidden = true;
    $('#waFooter').href = 'https://wa.me/' + (s.whatsapp || '5586988143564');

    const g = $('#grid');
    const list = menu.products.filter((p) => p.sizes.length);
    if (!list.length) { g.innerHTML = '<div class="empty" style="grid-column:1/-1">Cardápio de Natal chegando em breve ✨</div>'; return; }
    g.innerHTML = list.map((p) => {
      const ok = prodOk(p);
      const prices = p.sizes.filter(sizeOk).map((z) => z.price);
      const from = prices.length ? Math.min(...prices) : null;
      const multi = prices.length > 1 ? 'a partir de ' : '';
      return `<div role="button" tabindex="${ok ? 0 : -1}" class="card prod ${ok ? '' : 'out'}" data-id="${esc(p.id)}" ${ok ? '' : 'aria-disabled="true"'}>
        <div class="ph">${p.image ? `<img src="${imgSrc(p)}" alt="${esc(p.name)}" loading="lazy" decoding="async">` : '<span class="emo">🎄</span>'}${ok ? '' : '<span class="tag">Esgotado</span>'}</div>
        <div class="bd"><h3>${esc(p.name)}</h3><p>${esc(p.description)}</p>
        ${ok ? `<div class="from"><span><small>${multi}</small><b>${brl(from)}</b></span><span class="btn small">Escolher</span></div>` : ''}</div></div>`;
    }).join('');
  }

  // ---------- produto ----------
  const pd = $('#pd');
  function openProduct(id) {
    const p = menu.products.find((x) => x.id === id);
    if (!p || !prodOk(p)) return;
    sel = { p, sid: (p.sizes.find(sizeOk) || {}).id, qty: 1 };
    $('#pdName').textContent = p.name;
    $('#pdDesc').textContent = p.description;
    $('#pdImg').innerHTML = p.image ? `<img src="${imgSrc(p)}" alt="${esc(p.name)}">` : '<span class="emo">🎄</span>';
    $('#pdSizes').innerHTML = p.sizes.map((z) => `<button type="button" class="size" data-sid="${esc(z.id)}" ${sizeOk(z) ? '' : 'disabled'} aria-pressed="false">
      <span><b>${esc(z.name)}</b><small>${z.serves ? 'serve ' + esc(z.serves) : ''}${sizeOk(z) ? '' : ' · Esgotado'}</small></span><b>${brl(z.price)}</b></button>`).join('');
    paintProduct();
    setVH(); pd.showModal();
  }
  function paintProduct() {
    pd.querySelectorAll('.size').forEach((b) => b.setAttribute('aria-pressed', b.dataset.sid === sel.sid));
    const z = sel.p.sizes.find((x) => x.id === sel.sid);
    $('#pdQty').textContent = sel.qty;
    $('#pdAdd').textContent = `Adicionar ao pedido · ${brl(z.price * sel.qty)}`;
  }

  // ---------- carrinho ----------
  function prune() {
    const before = cart.length;
    cart = cart.filter((c) => { const f = find(c.pid, c.sid); return f && prodOk(f.p) && sizeOk(f.z); });
    if (cart.length !== before) { toast('Alguns itens do seu pedido não estão mais disponíveis.'); }
    persist();
  }
  const persist = () => save('dd_cart', cart);
  const total = () => cart.reduce((t, c) => { const f = find(c.pid, c.sid); return t + (f ? f.z.price * c.qty : 0); }, 0);
  const count = () => cart.reduce((t, c) => t + c.qty, 0);

  function renderBar() {
    const n = count();
    $('#bar').classList.toggle('on', n > 0);
    $('#barQty').textContent = `🛍️ ${n} ${n === 1 ? 'item' : 'itens'}`;
    $('#barTotal').textContent = brl(total());
  }
  function renderCart() {
    $('#items').innerHTML = cart.length ? cart.map((c, i) => {
      const { p, z } = find(c.pid, c.sid);
      return `<div class="item"><div class="it-top"><b>${esc(p.name)}</b><b>${brl(z.price * c.qty)}</b></div>
        <small>${esc(z.name)}${z.serves ? ' · serve ' + esc(z.serves) : ''}</small>
        <div class="it-bot"><div class="qty"><button type="button" data-q="-1" data-i="${i}" aria-label="Diminuir">−</button><span>${c.qty}</span><button type="button" data-q="1" data-i="${i}" aria-label="Aumentar">+</button></div>
        <button type="button" class="rm" data-rm="${i}">remover</button></div></div>`;
    }).join('') : '<p style="padding:20px 0;text-align:center">Seu pedido está vazio. Escolha uma sobremesa! 🍰</p>';
    $('#ctTotal').textContent = brl(total());
    $('#send').disabled = !cart.length;
    renderBar();
  }
  function renderOptions() {
    const s = menu.settings, today = todayIso();
    const dates = (s.dates || []).filter((d) => d >= today);
    $('#dateChips').innerHTML = dates.length
      ? dates.map((d) => `<button type="button" class="chip" data-date="${d}" aria-pressed="${form.date === d}">${fmtDate(d, true)}</button>`).join('')
      : '<span class="note">Nenhuma data disponível no momento. Fale com a gente pelo WhatsApp!</span>';
    $('#slotChips').innerHTML = (s.slots || []).map((t) => `<button type="button" class="chip" data-slot="${esc(t)}" aria-pressed="${form.slot === t}">${esc(t)}</button>`).join('');
    if (!dates.includes(form.date)) form.date = '';
    if (!(s.slots || []).includes(form.slot)) form.slot = '';
  }
  function fillForm() {
    ['name', 'phone', 'card', 'obs'].forEach((k) => { $('#' + k).value = form[k] || ''; });
  }
  const ct = $('#ct');
  function openCart() { setVH(); prune(); renderOptions(); fillForm(); renderCart(); clearErrors(); ct.showModal(); }

  // ---------- validação / envio ----------
  const phoneDigits = (v) => String(v || '').replace(/\D/g, '');
  function clearErrors() { document.querySelectorAll('.f.bad').forEach((e) => e.classList.remove('bad')); $('#formErr').hidden = true; }
  function validate() {
    clearErrors();
    const bad = [];
    const need = (key, ok) => { if (!ok) bad.push(key); };
    need('name', (form.name || '').trim().length >= 2);
    const ph = phoneDigits(form.phone); need('phone', ph.length >= 10 && ph.length <= 13);
    need('date', !!form.date); need('slot', !!form.slot);
    bad.forEach((k) => $(`[data-f="${k}"]`).classList.add('bad'));
    if (bad.length) {
      const e = $('#formErr'); e.hidden = false; e.textContent = 'Faltam alguns dados. Confira os campos em vermelho 💛';
      $(`[data-f="${bad[0]}"]`).scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
    return !bad.length;
  }
  function buildMessage() {
    const L = ['🎄 *PEDIDO DE NATAL – Doces Delas*', `👤 Nome: ${form.name.trim()}`, `📱 WhatsApp: ${form.phone.trim()}`, '🍰 *Itens:*'];
    cart.forEach((c) => {
      const { p, z } = find(c.pid, c.sid);
      L.push(`• ${c.qty}x ${p.name} – Tamanho ${z.name}${z.serves ? ` (serve ${z.serves})` : ''} – ${brl(z.price * c.qty)}`);
    });
    L.push(`💰 *Total dos produtos:* ${brl(total())}`);
    L.push('🏠 Retirada na doceria (sem entrega)');
    L.push(`📅 Data da retirada: ${fmtDate(form.date, true)} | ⏰ Horário: ${form.slot}`);
    if ((form.card || '').trim()) L.push(`💌 Cartão: ${form.card.trim()}`);
    if ((form.obs || '').trim()) L.push(`📝 Obs.: ${form.obs.trim()}`);
    L.push('Aguardo os dados para o pagamento de 50% e a reserva do pedido! 😊');
    return L.join('\n');
  }
  function send() {
    prune();
    if (!cart.length) { renderCart(); return; }
    if (!validate()) return;
    lastUrl = `https://wa.me/${menu.settings.whatsapp || '5586988143564'}?text=${encodeURIComponent(buildMessage())}`;
    const w = window.open(lastUrl, '_blank');
    if (!w) location.href = lastUrl;
    cart = []; persist(); renderCart(); renderBar();
    ct.close();
    $('#reopen').href = lastUrl;
    $('#done').classList.add('on');
  }

  // ---------- eventos ----------
  document.addEventListener('click', (e) => {
    const t = e.target;
    if (t.closest('[data-close]')) return t.closest('dialog').close();
    const pr = t.closest('.prod'); if (pr && !pr.classList.contains('out')) return openProduct(pr.dataset.id);
    const sz = t.closest('.size'); if (sz && !sz.disabled) { sel.sid = sz.dataset.sid; return paintProduct(); }
    const q = t.closest('[data-q]');
    if (q) { const c = cart[+q.dataset.i]; c.qty = Math.max(1, Math.min(50, c.qty + +q.dataset.q)); persist(); return renderCart(); }
    const rm = t.closest('[data-rm]'); if (rm) { cart.splice(+rm.dataset.rm, 1); persist(); renderCart(); if (!cart.length) ct.close(); return; }
    const d = t.closest('[data-date]'); if (d) { form.date = d.dataset.date; save('dd_form', form); return renderOptions(); }
    const sl = t.closest('[data-slot]'); if (sl) { form.slot = sl.dataset.slot; save('dd_form', form); return renderOptions(); }
  });
  document.addEventListener('keydown', (e) => { const pr = e.target.closest && e.target.closest('.prod'); if (pr && (e.key === 'Enter' || e.key === ' ') && !pr.classList.contains('out')) { e.preventDefault(); openProduct(pr.dataset.id); } });
  // altura real da área visível (iPhone: barras do Safari / teclado)
  const setVH = () => document.documentElement.style.setProperty('--vh', ((window.visualViewport && window.visualViewport.height) || window.innerHeight) + 'px');
  setVH(); window.addEventListener('resize', setVH); window.addEventListener('orientationchange', setVH);
  if (window.visualViewport) { visualViewport.addEventListener('resize', setVH); }
  $('#pdMinus').onclick = () => { sel.qty = Math.max(1, sel.qty - 1); paintProduct(); };
  $('#pdPlus').onclick = () => { sel.qty = Math.min(50, sel.qty + 1); paintProduct(); };
  $('#pdAdd').onclick = () => {
    const ex = cart.find((c) => c.pid === sel.p.id && c.sid === sel.sid);
    if (ex) ex.qty = Math.min(50, ex.qty + sel.qty); else cart.push({ pid: sel.p.id, sid: sel.sid, qty: sel.qty });
    persist(); renderBar(); pd.close(); toast('Adicionado ao pedido ✨');
  };
  $('#barBtn').onclick = openCart;
  $('#send').onclick = send;
  $('#doneClose').onclick = () => { $('#done').classList.remove('on'); window.scrollTo({ top: 0 }); };
  ['name', 'phone', 'card', 'obs'].forEach((k) => {
    $('#' + k).addEventListener('input', (e) => {
      if (k === 'phone') {
        let v = phoneDigits(e.target.value).slice(0, 11);
        if (v.length > 6) v = `(${v.slice(0, 2)}) ${v.slice(2, v.length - 4)}-${v.slice(-4)}`;
        else if (v.length > 2) v = `(${v.slice(0, 2)}) ${v.slice(2)}`;
        e.target.value = v;
      }
      form[k] = e.target.value; save('dd_form', form);
      const f = e.target.closest('.f'); if (f) f.classList.remove('bad');
    });
  });
  [pd, ct].forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));

  // ---------- início ----------
  renderBar();
  fetch('api/menu').then((r) => (r.ok ? r : fetch('menu.json'))).then((r) => r.json()).then((m) => {
    menu = m; renderMenu(); prune(); renderBar();
  }).catch(() => { $('#grid').innerHTML = '<div class="empty" style="grid-column:1/-1">Não conseguimos carregar o cardápio. Tente de novo em instantes 💛</div>'; });
})();
