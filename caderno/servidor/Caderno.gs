/**
 * Caderno de Notas EMFAL — servidor
 * © 2026 Pedro Ricardo Motta Mattos Fernandez (@pedror_motta). Todos os direitos reservados.
 *
 * Projeto Apps Script separado, na conta pedro.motta@edu.pbh.gov.br.
 * Não guarda senha nem cadastro: cada pedido traz o token do login do super app,
 * e este servidor confere o token no servidor do Corretor (que sabe quem é o professor
 * e quais turmas ele tem). As notas ficam na planilha "Caderno de Notas EMFAL", criada
 * sozinha no Drive na primeira vez.
 *
 * Publicar: Implantar > Nova implantação > App da Web
 *   Executar como: Eu   ·   Quem pode acessar: Qualquer pessoa
 */
var CORRETOR_API = 'https://script.google.com/macros/s/AKfycbzCbPfrmF1AZhXP2xh0Se-mMQUJlWqbTkCZ8doxeNOsn5XHBE-2YMW-M6T4_R3BtBrF/exec';
var NOME_PLANILHA = 'Caderno de Notas EMFAL';
var CAB_ATIV = ['id', 'professor', 'professorNome', 'ano', 'trimestre', 'turma', 'componente', 'nome', 'tipo', 'data', 'valor', 'origem', 'excluida', 'atualizadoEm'];
var CAB_NOTA = ['chave', 'atividadeId', 'estudanteId', 'nota', 'professor', 'atualizadoEm'];
var CONFIG_PADRAO = { pontos: { '1': 30, '2': 30, '3': 40 }, arred: '0.1', media: 60 };

function doGet() { return json_({ ok: true, res: 'Caderno de Notas EMFAL no ar.' }); }

function doPost(e) {
  try {
    var p = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var fn = String(p.fn || ''), a = p.args || [];
    if (fn === 'situacao') return json_({ ok: true, res: { ok: true } });
    if (fn === 'buscarSGE') return json_({ ok: true, res: buscarSGE_(a[0]) });
    var eu = quem_(a[0]);
    var res;
    if (fn === 'sync') res = sync_(eu, a[1] || [], String(a[2] || new Date().getFullYear()));
    else if (fn === 'salvarConfig') res = salvarConfig_(eu, a[1]);
    else if (fn === 'publicarSGE') res = publicarSGE_(eu, a[1]);
    else throw new Error('Função desconhecida: ' + fn);
    return json_({ ok: true, res: res });
  } catch (err) {
    return json_({ ok: false, erro: String((err && err.message) || err) });
  }
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

// ---------- quem está pedindo (conferido no servidor do Corretor) ----------
function quem_(token) {
  token = String(token || '');
  if (!token) throw new Error('SESSAO: Entre de novo no app EMFAL.');
  var chave = 'tk_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token)).slice(0, 40);
  var cache = CacheService.getScriptCache(), c = cache.get(chave);
  if (c) return JSON.parse(c);
  var r = UrlFetchApp.fetch(CORRETOR_API, {
    method: 'post', contentType: 'text/plain;charset=utf-8', muteHttpExceptions: true, followRedirects: true,
    payload: JSON.stringify({ fn: 'carregar', args: [token] })
  });
  var j; try { j = JSON.parse(r.getContentText()); } catch (x) { throw new Error('O servidor do Corretor está ocupado. Tente de novo em instantes.'); }
  if (!j || !j.ok) {
    var m = String((j && j.erro) || 'Sessão inválida.');
    if (/SESSAO/.test(m)) throw new Error('SESSAO: Sua sessão venceu. Entre de novo no app EMFAL.');
    throw new Error(m.replace(/^Error: /, ''));
  }
  var d = j.res || {}, eu = d.eu || {};
  if (!eu.usuario) throw new Error('SESSAO: Entre de novo no app EMFAL.');
  var turmas = {};
  (d.estudantes || []).forEach(function (x) { turmas[x.turma] = 1; });
  var info = { usuario: String(eu.usuario).toLowerCase(), nome: eu.nome || eu.usuario, coord: eu.perfil === 'coordenacao', turmas: Object.keys(turmas) };
  try { cache.put(chave, JSON.stringify(info), 3600); } catch (x) {}
  return info;
}

// ---------- planilha ----------
function planilha_() {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty('PLANILHA');
  if (id) { try { return SpreadsheetApp.openById(id); } catch (x) {} }
  var ss = SpreadsheetApp.create(NOME_PLANILHA);
  var a = ss.getSheets()[0]; a.setName('Atividades'); a.appendRow(CAB_ATIV); a.setFrozenRows(1);
  var n = ss.insertSheet('Notas'); n.appendRow(CAB_NOTA); n.setFrozenRows(1);
  var c = ss.insertSheet('Config'); c.appendRow(['chave', 'valor']); c.appendRow(['config', JSON.stringify(CONFIG_PADRAO)]);
  props.setProperty('PLANILHA', ss.getId());
  return ss;
}
function ler_(aba, cab) {
  var v = aba.getDataRange().getValues(), out = [];
  for (var i = 1; i < v.length; i++) { var o = { _l: i + 1 }; for (var k = 0; k < cab.length; k++) o[cab[k]] = v[i][k]; out.push(o); }
  return out;
}
function linha_(o, cab) { return cab.map(function (k) { return o[k] === undefined || o[k] === null ? '' : o[k]; }); }

function config_(ss) {
  var v = ss.getSheetByName('Config').getDataRange().getValues();
  for (var i = 1; i < v.length; i++) if (v[i][0] === 'config') { try { return mesclar_(JSON.parse(v[i][1])); } catch (x) {} }
  return CONFIG_PADRAO;
}
function mesclar_(c) {
  var o = JSON.parse(JSON.stringify(CONFIG_PADRAO));
  if (c && c.pontos) ['1', '2', '3'].forEach(function (t) { var x = Number(c.pontos[t]); if (x > 0) o.pontos[t] = x; });
  if (c && ['1', '0.5', '0.1', '0.01'].indexOf(String(c.arred)) >= 0) o.arred = String(c.arred);
  if (c && Number(c.media) > 0 && Number(c.media) <= 100) o.media = Number(c.media);
  return o;
}
function salvarConfig_(eu, cfg) {
  if (!eu.coord) throw new Error('Só a coordenação muda as regras do caderno.');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var ss = planilha_(), aba = ss.getSheetByName('Config'), v = aba.getDataRange().getValues(), c = mesclar_(cfg);
    for (var i = 1; i < v.length; i++) if (v[i][0] === 'config') { aba.getRange(i + 1, 2).setValue(JSON.stringify(c)); return c; }
    aba.appendRow(['config', JSON.stringify(c)]); return c;
  } finally { lock.releaseLock(); }
}

// ---------- sincronização ----------
// ops: [{t:'a', a:{atividade}}, {t:'n', a:atividadeId, e:estudanteId, v:nota|null, em:ms}]
// Vale a alteração mais recente (campo em/atualizadoEm, em milissegundos).
function sync_(eu, ops, ano) {
  var ss = planilha_();
  var recusadas = [];
  if (ops.length) {
    var lock = LockService.getScriptLock(); lock.waitLock(25000);
    try { recusadas = aplicar_(ss, eu, ops); SpreadsheetApp.flush(); } finally { lock.releaseLock(); }
  }
  var ativ = ler_(ss.getSheetByName('Atividades'), CAB_ATIV).filter(function (x) {
    return String(x.ano) === ano && (eu.coord || x.professor === eu.usuario);
  });
  var ids = {}; ativ.forEach(function (x) { ids[x.id] = 1; });
  var notas = ler_(ss.getSheetByName('Notas'), CAB_NOTA).filter(function (x) { return ids[x.atividadeId]; })
    .map(function (x) { return { a: x.atividadeId, e: String(x.estudanteId), v: x.nota === '' ? null : Number(x.nota), em: Number(x.atualizadoEm) || 0 }; });
  ativ = ativ.map(function (x) {
    return { id: x.id, professor: x.professor, professorNome: x.professorNome, ano: String(x.ano), trimestre: String(x.trimestre), turma: x.turma,
      componente: x.componente, nome: x.nome, tipo: x.tipo, data: x.data instanceof Date ? Utilities.formatDate(x.data, 'America/Sao_Paulo', 'yyyy-MM-dd') : String(x.data || ''),
      valor: Number(x.valor) || 0, origem: x.origem || '', excluida: x.excluida === true || x.excluida === 'SIM', atualizadoEm: Number(x.atualizadoEm) || 0 };
  });
  return { eu: { usuario: eu.usuario, nome: eu.nome, coord: eu.coord }, config: config_(ss), atividades: ativ, notas: notas, recusadas: recusadas, agora: Date.now() };
}

function aplicar_(ss, eu, ops) {
  var abaA = ss.getSheetByName('Atividades'), abaN = ss.getSheetByName('Notas');
  var ativ = ler_(abaA, CAB_ATIV), porId = {};
  ativ.forEach(function (x) { porId[x.id] = x; });
  var notas = ler_(abaN, CAB_NOTA), porChave = {};
  notas.forEach(function (x) { porChave[x.chave] = x; });
  var mudA = {}, novasA = [], mudN = {}, novasN = [], recusadas = [];
  var turmaOk = function (t) { return eu.coord || eu.turmas.indexOf(t) >= 0; };

  ops.forEach(function (op) {
    if (op.t === 'a' && op.a && op.a.id) {
      var a = op.a, ex = porId[a.id];
      if (ex && ex.professor !== eu.usuario) return recusadas.push({ id: a.id, motivo: 'Atividade de outro professor.' });
      if (!turmaOk(a.turma)) return recusadas.push({ id: a.id, motivo: 'Turma ' + a.turma + ' não está entre as suas.' });
      var em = Number(a.atualizadoEm) || Date.now();
      if (ex && Number(ex.atualizadoEm) >= em) return;
      var o = { id: String(a.id), professor: eu.usuario, professorNome: eu.nome, ano: String(a.ano), trimestre: String(a.trimestre), turma: String(a.turma),
        componente: String(a.componente || ''), nome: String(a.nome || '').slice(0, 120), tipo: String(a.tipo || ''), data: String(a.data || ''),
        valor: Math.max(0, Number(a.valor) || 0), origem: String(a.origem || ''), excluida: a.excluida ? 'SIM' : '', atualizadoEm: em };
      if (ex && ex._l) { o._l = ex._l; mudA[a.id] = o; } else if (ex) { novasA[novasA.indexOf(ex)] = o; } else novasA.push(o);
      porId[a.id] = o;
    } else if (op.t === 'n' && op.a && op.e != null) {
      var at = porId[op.a];
      if (!at || at.professor !== eu.usuario) return recusadas.push({ id: op.a, motivo: 'Nota de atividade que não é sua.' });
      var ch = op.a + '|' + op.e, exN = porChave[ch], emN = Number(op.em) || Date.now();
      if (exN && Number(exN.atualizadoEm) >= emN) return;
      var v = op.v === null || op.v === '' || op.v === undefined ? '' : Number(op.v);
      if (v !== '' && (isNaN(v) || v < 0)) return recusadas.push({ id: ch, motivo: 'Nota inválida.' });
      var n = { chave: ch, atividadeId: op.a, estudanteId: String(op.e), nota: v, professor: eu.usuario, atualizadoEm: emN };
      if (exN && exN._l) { n._l = exN._l; mudN[ch] = n; } else if (exN) { novasN[novasN.indexOf(exN)] = n; } else novasN.push(n);
      porChave[ch] = n;
    }
  });

  Object.keys(mudA).forEach(function (k) { var o = mudA[k]; abaA.getRange(o._l, 1, 1, CAB_ATIV.length).setValues([linha_(o, CAB_ATIV)]); });
  if (novasA.length) abaA.getRange(abaA.getLastRow() + 1, 1, novasA.length, CAB_ATIV.length).setValues(novasA.map(function (o) { return linha_(o, CAB_ATIV); }));
  Object.keys(mudN).forEach(function (k) { var o = mudN[k]; abaN.getRange(o._l, 1, 1, CAB_NOTA.length).setValues([linha_(o, CAB_NOTA)]); });
  if (novasN.length) abaN.getRange(abaN.getLastRow() + 1, 1, novasN.length, CAB_NOTA.length).setValues(novasN.map(function (o) { return linha_(o, CAB_NOTA); }));
  return recusadas;
}

// ---------- envio ao SGE por código ----------
// O professor lança no celular e abre o SGE no computador: o código de 6 letras leva os totais
// de um aparelho para o outro. Vale 6 horas e fica só na memória temporária do servidor.
var LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function publicarSGE_(eu, pacote) {
  if (!pacote || !pacote.alunos || !pacote.alunos.length) throw new Error('Não há totais para enviar.');
  if (!eu.coord && eu.turmas.indexOf(pacote.turma) < 0) throw new Error('Turma ' + pacote.turma + ' não está entre as suas.');
  var txt = JSON.stringify(pacote);
  if (txt.length > 90000) throw new Error('Turma grande demais para um código só.');
  var cache = CacheService.getScriptCache(), cod = '';
  for (var t = 0; t < 10; t++) {
    cod = ''; for (var i = 0; i < 6; i++) cod += LETRAS.charAt(Math.floor(Math.random() * LETRAS.length));
    if (!cache.get('sge_' + cod)) break;
  }
  cache.put('sge_' + cod, txt, 21600);
  return { codigo: cod, validoAte: Date.now() + 21600000 };
}
function buscarSGE_(cod) {
  cod = String(cod || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (cod.length !== 6) throw new Error('O código tem 6 letras e números.');
  var v = CacheService.getScriptCache().get('sge_' + cod);
  if (!v) throw new Error('Código não encontrado ou vencido (vale 6 horas). Gere outro no Caderno de Notas.');
  return JSON.parse(v);
}

// Rode uma vez pelo editor para criar a planilha e autorizar o acesso ao Drive e à internet.
function prepararPrimeiraVez() {
  var ss = planilha_();
  UrlFetchApp.fetch(CORRETOR_API, { method: 'post', payload: JSON.stringify({ fn: 'situacao', args: [] }), contentType: 'text/plain;charset=utf-8', muteHttpExceptions: true });
  Logger.log('Pronto. Planilha: ' + ss.getUrl());
}
