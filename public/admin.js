(() => {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Math.random().toString(36).slice(2, 10);
  const fmtDate = (iso) => { const [y, m, d] = iso.split('-'); return `${d}/${m}/${y}`; };

  let data = null, open = new Set(), dirty = false;

  const api = async (url, opt = {}) => {
    const r = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...opt });
    if (r.status === 401 && !url.includes('/login')) { showLogin(); throw new Error('login'); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'Erro');
    return j;
  };
  function mark(d) { dirty = d; $('#st').textContent = d ? 'Alterações não salvas…' : 'Tudo salvo ✓'; $('#st').style.color = d ? 'var(--err)' : ''; }
  function showLogin() { $('#app').hidden = true; $('#login').hidden = false; $('#pw').focus(); }

  async function start() {
    try { data = await api('/api/admin/data'); } catch { return; }
    $('#login').hidden = true; $('#app').hidden = false; render();
  }

  // ---------- render ----------
  function render() {
    const s = data.settings;
    $('#main').innerHTML = `
    <section class="card panel"><h2>⚙️ Configurações do Natal</h2>
      <div class="row c2">
        <div class="f"><label>Encomendas até (data limite)</label><input type="date" data-k="settings.deadline" value="${esc(s.deadline)}"></div>
        <div class="f"><label>WhatsApp da doceria (com 55 + DDD)</label><input data-k="settings.whatsapp" value="${esc(s.whatsapp)}" inputmode="numeric"></div>
      </div>
      <div class="f"><label>Datas de entrega disponíveis</label>
        <div>${s.dates.map((d, i) => `<span class="pill">${fmtDate(d)}<button type="button" data-act="rmdate" data-i="${i}" aria-label="Remover">✕</button></span>`).join('') || '<span class="note">Nenhuma data cadastrada.</span>'}</div>
        <div class="tools"><input type="date" id="newDate" style="width:auto"><button type="button" class="btn small" data-act="adddate">+ Adicionar data</button></div></div>
      <div class="f"><label>Faixas de horário (uma por linha)</label><textarea id="slots" rows="4">${esc(s.slots.join('\n'))}</textarea></div>
    </section>

    <div class="tools" style="justify-content:space-between;margin-bottom:12px"><h2 class="fred" style="font-size:1.4rem">🍰 Sobremesas (${data.products.length})</h2>
      <button type="button" class="btn" data-act="addprod">+ Nova sobremesa</button></div>
    ${data.products.map(prodHtml).join('') || '<p class="note card panel">Nenhuma sobremesa ainda. Toque em “Nova sobremesa” para começar.</p>'}`;
  }

  function prodHtml(p, i) {
    const isOpen = open.has(p.id), n = data.products.length;
    const prices = p.sizes.map((z) => z.price).filter((x) => x > 0);
    return `<article class="card panel">
      <div class="p-head">
        <div class="th">${p.image ? `<img src="${esc(p.image)}" alt="">` : '🎄'}</div>
        <div class="tt"><b>${esc(p.name) || 'Sem nome'}</b><span class="note">${p.sizes.length} tamanho(s)${prices.length ? ' · a partir de R$ ' + Math.min(...prices).toFixed(2).replace('.', ',') : ''}${p.soldOut ? ' · ESGOTADO' : ''}</span></div>
        <div class="tools"><button class="btn small ghost" type="button" data-act="up" data-i="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Subir">↑</button>
        <button class="btn small ghost" type="button" data-act="down" data-i="${i}" ${i === n - 1 ? 'disabled' : ''} aria-label="Descer">↓</button>
        <button class="btn small" type="button" data-act="toggle" data-i="${i}">${isOpen ? 'Fechar' : 'Editar'}</button></div>
      </div>
      ${isOpen ? `<div class="p-body">
        <div class="f"><label>Nome</label><input data-k="products.${i}.name" value="${esc(p.name)}" maxlength="80"></div>
        <div class="f"><label>Descrição</label><textarea data-k="products.${i}.description" maxlength="500">${esc(p.description)}</textarea></div>
        <div class="f"><label>Foto</label><div class="tools"><input type="file" accept="image/*" data-up="${i}" style="width:auto">${p.image ? `<button type="button" class="btn small danger" data-act="rmimg" data-i="${i}">Remover foto</button>` : ''}</div><span class="note" id="upst${i}"></span></div>
        <label class="chk"><input type="checkbox" data-k="products.${i}.soldOut" ${p.soldOut ? 'checked' : ''}> Produto esgotado</label>
        <h3 class="h3">Tamanhos e preços</h3>
        ${p.sizes.map((z, j) => `<div class="szrow"><div class="row size">
          <div class="f"><label>Nome do tamanho</label><input data-k="products.${i}.sizes.${j}.name" value="${esc(z.name)}" placeholder="Ex.: Pequeno" maxlength="40"></div>
          <div class="f"><label>Rendimento</label><input data-k="products.${i}.sizes.${j}.serves" value="${esc(z.serves)}" placeholder="Ex.: 6 pessoas" maxlength="40"></div>
          <div class="f"><label>Preço (R$)</label><input type="number" min="0" step="0.01" inputmode="decimal" data-k="products.${i}.sizes.${j}.price" value="${z.price}"></div>
          <div class="f" style="justify-content:flex-end"><button type="button" class="btn small danger" data-act="rmsize" data-i="${i}" data-j="${j}">Remover</button></div>
        </div><label class="chk"><input type="checkbox" data-k="products.${i}.sizes.${j}.soldOut" ${z.soldOut ? 'checked' : ''}> Tamanho esgotado</label></div>`).join('')}
        <div class="tools"><button type="button" class="btn small" data-act="addsize" data-i="${i}">+ Adicionar tamanho</button>
        <button type="button" class="btn small danger" data-act="rmprod" data-i="${i}">Excluir sobremesa</button></div>
      </div>` : ''}
    </article>`;
  }

  // ---------- edição ----------
  function setPath(path, val) {
    const keys = path.split('.'); let o = data;
    keys.slice(0, -1).forEach((k) => { o = o[k]; });
    o[keys.at(-1)] = val;
  }
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'slots') { data.settings.slots = t.value.split('\n').map((x) => x.trim()).filter(Boolean); return mark(true); }
    if (!t.dataset.k || t.type === 'checkbox') return;
    setPath(t.dataset.k, t.type === 'number' ? Number(t.value) || 0 : t.value);
    mark(true);
    if (/\.name$/.test(t.dataset.k) && /^products\.\d+\.name$/.test(t.dataset.k)) {
      const art = t.closest('article'); if (art) art.querySelector('.tt b').textContent = t.value || 'Sem nome';
    }
  });
  document.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.type === 'checkbox' && t.dataset.k) { setPath(t.dataset.k, t.checked); mark(true); }
    if (t.dataset.up !== undefined && t.files[0]) {
      const i = +t.dataset.up, st = $('#upst' + i);
      try {
        st.textContent = 'Enviando foto…';
        const url = (await api('/api/admin/upload', { method: 'POST', body: JSON.stringify({ data: await shrink(t.files[0]) }) })).url;
        data.products[i].image = url; mark(true); render();
      } catch (err) { if (st) st.textContent = 'Não deu certo: ' + err.message; }
    }
  });
  function shrink(file) {
    return new Promise((res, rej) => {
      const img = new Image(), u = URL.createObjectURL(file);
      img.onload = () => {
        const max = 1000, k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(u); res(c.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => rej(new Error('Arquivo de imagem inválido'));
      img.src = u;
    });
  }
  const move = (i, d) => { const a = data.products; [a[i], a[i + d]] = [a[i + d], a[i]]; };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const i = +b.dataset.i, j = +b.dataset.j, a = b.dataset.act, P = data.products;
    if (a === 'adddate') {
      const v = $('#newDate').value; if (!v) return;
      if (!data.settings.dates.includes(v)) data.settings.dates.push(v), data.settings.dates.sort();
    }
    else if (a === 'rmdate') data.settings.dates.splice(i, 1);
    else if (a === 'addprod') { const p = { id: uid(), name: 'Nova sobremesa', description: '', image: '', soldOut: false, sizes: [{ id: uid(), name: '', serves: '', price: 0, soldOut: false }] }; P.push(p); open.add(p.id); }
    else if (a === 'toggle') open.has(P[i].id) ? open.delete(P[i].id) : open.add(P[i].id);
    else if (a === 'up') move(i, -1);
    else if (a === 'down') move(i, 1);
    else if (a === 'rmprod') { if (!confirm(`Excluir “${P[i].name}”? Isso não pode ser desfeito.`)) return; P.splice(i, 1); }
    else if (a === 'addsize') P[i].sizes.push({ id: uid(), name: '', serves: '', price: 0, soldOut: false });
    else if (a === 'rmsize') P[i].sizes.splice(j, 1);
    else if (a === 'rmimg') P[i].image = '';
    mark(true); render();
  });

  // ---------- salvar / login ----------
  $('#save').onclick = async () => {
    const bad = data.products.find((p) => p.sizes.some((z) => !z.name.trim()));
    if (bad) { alert(`“${bad.name}” tem um tamanho sem nome. Preencha ou remova.`); open.add(bad.id); render(); return; }
    $('#save').disabled = true; $('#st').textContent = 'Salvando…';
    try { data = await api('/api/admin/data', { method: 'PUT', body: JSON.stringify(data) }); mark(false); render(); }
    catch (err) { $('#st').textContent = 'Erro ao salvar: ' + err.message; }
    $('#save').disabled = false;
  };
  $('#lf').onsubmit = async (e) => {
    e.preventDefault();
    try { await api('/api/login', { method: 'POST', body: JSON.stringify({ password: $('#pw').value }) }); $('#pw').value = ''; $('#le').hidden = true; start(); }
    catch (err) { $('#le').hidden = false; $('#le').textContent = err.message; }
  };
  $('#out').onclick = async () => { await fetch('/api/logout', { method: 'POST' }); location.reload(); };
  window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  start();
})();
