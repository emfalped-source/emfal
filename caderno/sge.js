/* Favorito "Preencher SGE" — Caderno de Notas EMFAL
   © 2026 Pedro Ricardo Motta Mattos Fernandez (@pedror_motta).
   Roda na página do SGE quando o professor clica no favorito. Só PREENCHE os campos: não salva nada.
   Casa cada total pelo NOME do estudante (nunca pela posição da linha). __API__ é trocado pelo
   endereço do servidor do caderno na hora de instalar o favorito. */
(function () {
  var API = '__API__';
  var ID = 'emfal-sge-painel';
  var velho = document.getElementById(ID); if (velho) { velho.remove(); return; }

  function norm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z ]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function docs() {
    var out = [];
    (function walk(w) {
      try { if (w.document && w.document.documentElement) out.push(w.document); } catch (e) { return; }
      for (var i = 0; i < w.frames.length; i++) walk(w.frames[i]);
    })(window);
    return out;
  }
  var host = document.body && document.body.tagName === 'BODY' ? document : docs().filter(function (d) { return d.body && d.body.tagName === 'BODY'; })[0];
  if (!host) { alert('Não encontrei a página do SGE.'); return; }

  var p = host.createElement('div'); p.id = ID;
  p.setAttribute('style', 'position:fixed;top:12px;right:12px;z-index:2147483647;width:340px;max-height:90vh;overflow:auto;background:#fff;border:2px solid #1F5C6B;border-radius:14px;box-shadow:0 8px 30px rgba(0,0,0,.25);font:14px/1.4 Arial,sans-serif;color:#16202E;padding:14px');
  p.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b style="color:#1F5C6B;font-size:16px">Preencher SGE · EMFAL</b><button data-x style="border:0;background:none;font-size:20px;cursor:pointer">×</button></div>' +
    '<div data-corpo><label style="display:block;font-weight:bold;margin-bottom:4px">Código do Caderno ou texto copiado</label>' +
    '<textarea data-in rows="3" style="width:100%;box-sizing:border-box;border:1px solid #999;border-radius:8px;padding:8px;font:16px Arial;text-transform:none" placeholder="Ex.: K7M2QX"></textarea>' +
    '<label style="display:flex;gap:6px;align-items:center;margin:8px 0"><input type="checkbox" data-ponto> Usar ponto no lugar de vírgula (17.5)</label>' +
    '<button data-ir style="width:100%;height:40px;border:0;border-radius:10px;background:#1F5C6B;color:#fff;font-weight:bold;font-size:15px;cursor:pointer">Preencher</button></div>' +
    '<div data-msg style="margin-top:10px"></div>';
  host.body.appendChild(p);
  var $ = function (s) { return p.querySelector(s); };
  $('[data-x]').onclick = function () { p.remove(); };
  $('[data-in]').focus();
  function msg(h) { $('[data-msg]').innerHTML = h; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  $('[data-ir]').onclick = function () {
    var t = $('[data-in]').value.trim();
    if (/^EMFAL-SGE1\|/.test(t)) { try { return preencher(JSON.parse(t.slice(11))); } catch (e) { return msg('<b style="color:#B42318">Texto incompleto. Copie de novo no Caderno.</b>'); } }
    var cod = t.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cod.length !== 6) return msg('<b style="color:#B42318">Digite o código de 6 letras e números ou cole o texto do Caderno.</b>');
    if (!/^https:/.test(API)) return msg('<b style="color:#B42318">Este favorito foi instalado antes do servidor estar pronto. Cole o texto copiado ou instale o favorito de novo.</b>');
    msg('Buscando…');
    fetch(API, { method: 'POST', body: JSON.stringify({ fn: 'buscarSGE', args: [cod] }), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, credentials: 'omit' })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (!j.ok) throw new Error(String(j.erro).replace(/^Error: /, '')); preencher(j.res); })
      .catch(function (e) { msg('<b style="color:#B42318">' + esc(e.message || 'Não consegui buscar o código.') + '</b><br>Se o SGE bloquear, use <b>Copiar texto</b> no Caderno, no mesmo computador.'); });
  };

  function camposDa(linha) {
    return Array.prototype.filter.call(linha.querySelectorAll('input'), function (i) {
      var ty = (i.type || 'text').toLowerCase();
      return ['text', 'number', 'tel', ''].indexOf(ty) >= 0 && !i.disabled && !i.readOnly && i.offsetParent !== null;
    });
  }
  function linhaDe(nome, usadas) {
    var alvo = norm(nome), exatas = [], parciais = [];
    docs().forEach(function (d) {
      Array.prototype.forEach.call(d.querySelectorAll('tr,[role=row]'), function (tr) {
        if (usadas.indexOf(tr) >= 0 || tr.querySelector('tr')) return;
        var cel = Array.prototype.some.call(tr.querySelectorAll('td,th,[role=cell],[role=gridcell],span,a,label'), function (c) { return norm(c.textContent) === alvo; });
        if (cel) exatas.push(tr);
        else if ((' ' + norm(tr.textContent) + ' ').indexOf(' ' + alvo + ' ') >= 0) parciais.push(tr);
      });
    });
    if (exatas.length === 1) return { tr: exatas[0] };
    if (exatas.length > 1) return { erro: 'nome repetido na tela' };
    if (parciais.length) return { erro: 'nome diferente no SGE, confira: ' + parciais.slice(0, 2).map(function (tr) { return String(tr.textContent).replace(/\s+/g, ' ').trim().slice(0, 40); }).join(' / ') };
    return { erro: 'não encontrado na tela' };
  }
  function setar(el, v) {
    var w = el.ownerDocument.defaultView, d = Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, 'value');
    el.focus();
    if (d && d.set) d.set.call(el, v); else el.value = v;
    ['input', 'keyup', 'change'].forEach(function (t) { el.dispatchEvent(new w.Event(t, { bubbles: true })); });
    el.blur();
    el.style.background = '#E3F4EA'; el.style.outline = '2px solid #1B7F4B';
  }

  var coluna = null;
  function preencher(pac) {
    if (!pac || !pac.alunos) return msg('<b style="color:#B42318">Pacote vazio.</b>');
    var achados = [], falhas = [], usadas = [], multi = false;
    pac.alunos.forEach(function (a) {
      var r = linhaDe(a[0], usadas);
      if (!r.tr) return falhas.push([a[0], a[1], r.erro]);
      var cs = camposDa(r.tr);
      if (!cs.length) return falhas.push([a[0], a[1], 'linha sem campo de nota']);
      if (cs.length > 1) multi = true;
      usadas.push(r.tr); achados.push({ a: a, tr: r.tr, cs: cs });
    });
    if (!achados.length) return msg('<b style="color:#B42318">Não achei nenhum estudante desta lista na tela.</b><br>Confira se abriu a turma ' + esc(pac.turmaNome || pac.turma) + ' e o componente ' + esc(pac.componente) + '.');
    if (multi && coluna === null) {
      $('[data-corpo]').style.display = 'none';
      msg('<b>Esta tela tem mais de um campo por estudante.</b><br>Clique no campo do total de <b>' + esc(achados[0].a[0]) + '</b> para eu saber qual coluna usar.');
      var ouvir = function (ev) {
        var el = ev.target, it = achados.filter(function (x) { return x.cs.indexOf(el) >= 0; })[0];
        if (!it) return;
        coluna = it.cs.indexOf(el);
        docs().forEach(function (d) { d.removeEventListener('click', ouvir, true); });
        ev.preventDefault(); preencher(pac);
      };
      docs().forEach(function (d) { d.addEventListener('click', ouvir, true); });
      return;
    }
    var ponto = $('[data-ponto]').checked, n = 0;
    achados.forEach(function (x) {
      var el = x.cs[coluna === null ? 0 : Math.min(coluna, x.cs.length - 1)], v = String(x.a[1]);
      setar(el, ponto ? v.replace(',', '.') : v.replace('.', ','));
      n++;
    });
    $('[data-corpo]').style.display = 'none';
    msg('<div style="background:#E3F4EA;border-radius:8px;padding:8px"><b style="color:#1B7F4B">' + n + ' de ' + pac.alunos.length + ' preenchidos.</b><br>' + esc(pac.turmaNome || pac.turma) + ' · ' + esc(pac.componente) + ' · ' + esc(pac.trimestre) + 'º tri</div>' +
      (falhas.length ? '<p style="margin:8px 0 4px;color:#B42318"><b>Lançar à mão (' + falhas.length + '):</b></p><ul style="margin:0;padding-left:18px">' + falhas.map(function (f) { return '<li>' + esc(f[0]) + ': <b>' + esc(f[1]) + '</b> <small>(' + esc(f[2]) + ')</small></li>'; }).join('') + '</ul>' : '') +
      '<p style="margin:10px 0 0"><b>Nada foi salvo.</b> Confira os campos verdes e clique em salvar no SGE.</p>');
  }
})();
