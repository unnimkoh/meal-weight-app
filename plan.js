/* 적은 글 → 단백질·탄수·지방(어림), 하루 권장량, 다음 끼니. 개인 기준 숫자는 서버에서 받아 넘긴다 */
var Plan = (function () {
  var FD = typeof FOODS !== 'undefined' ? FOODS : require('./foods.js');
  var NUM = { 반: .5, 한: 1, 하나: 1, 두: 2, 둘: 2, 세: 3, 셋: 3, 네: 4, 넷: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10 };
  var UNITS = 'kg|g|그램|ml|개|알|구|공기|그릇|접시|인분|조각|토막|덩이|덩어리|장|줄|봉지|봉|팩|쪽|컵|잔|병|캔|큰술|숟갈|숟가락|스푼|티스푼|작은술|줌|피스|점|판|모|마리|꼬치|대|스쿱';
  var SAME = { 그램: 'g', ml: 'g', 덩어리: '덩이', 봉지: '봉', 숟가락: '숟갈', 티스푼: '작은술' };
  var N = '(\\d+(?:\\.\\d+)?(?:\\/\\d+)?|반|하나|한|두|둘|세|셋|네|넷|다섯|여섯|일곱|여덟|아홉|열)';
  var QTY = new RegExp('^(.*?)\\s*' + N + '\\s*(' + UNITS + ')(?:\\s*(반))?(?:\\s*(?:정도|쯤|가량|만))?$', 'i');
  var LEAD = new RegExp('^' + N + '\\s*(' + UNITS + ')\\s+(.+)$', 'i'), BARE = /^(.*?)\s*(\d+(?:\.\d+)?(?:\/\d+)?|\s반)$/, SOME = { 조금: .5, 약간: .5, 살짝: .5, 많이: 1.5, 듬뿍: 1.5 };
  var GEN = { g: 1, 큰술: 15, 스푼: 15, 숟갈: 15, 작은술: 5, 컵: 200, 잔: 200 };
  /* 낱개 단위인데 그 음식의 한 개 무게가 표에 없을 때. 한 접시로 세면 몇 배로 커지므로 작은 조각으로 짐작하고 짐작했다고 알린다 */
  var PIECE = { 알: 15, 점: 15, 피스: 20, 조각: 25, 쪽: 20, 구: 20, 개: 20, 장: 20, 줄: 30, 대: 60, 꼬치: 50, 토막: 60 }, KIN = { 알: ['개', '구', '피스'], 구: ['알', '개'], 피스: ['조각', '점', '알', '개'], 점: ['조각', '피스'], 조각: ['점', '피스', '쪽'], 쪽: ['조각', '장'], 개: ['알', '피스', '조각', '점', '장', '마리', '꼬치'] };
  function piece(f, u, n) {
    var k = (KIN[u] || []).filter(function (x) { return f.u[x]; })[0]; if (k && (u === '개' || f.u[k] <= 200)) return f.u[k];
    return u === '개' && (n <= 1 || f.g >= 300) ? f.g : Math.min(PIECE[u], f.g);   // 「덮밥 1개」·「국수 2개」는 그릇으로 본다
  }
  function norm(s) { return String(s).toLowerCase().replace(/달걀/g, '계란').replace(/돈까스/g, '돈가스').replace(/브로컬리|브로코리/g, '브로콜리').replace(/[\s.'"“”‘’!~?_-]/g, ''); }
  var DB = null, ALIAS = {};
  FD.forEach(function (f) { var o = { name: f[0], p: f[1], c: f[2], f: f[3], g: f[4], u: f[6], rice: f[7] }; [f[0]].concat(f[5] ? f[5].split(',') : []).forEach(function (a) { ALIAS[norm(a)] = o; }); });
  var ZERO = '물,탄산수,커피,아메리카노,블랙커피,아아,녹차,차,보리차,제로콜라,에스프레소,콜드브루,소금,식초,후추,허브티'.split(',');
  ZERO.forEach(function (a) { ALIAS[a] = { name: a, p: 0, c: 0, f: 0, g: 200, u: {} }; });
  /* 제품마다 값이 크게 달라 짐작하지 않는 이름 */
  var ASK = /(그릭요거트|그릭요구르트|프로틴\S*|단백질\S*|쉐이크|셰이크|도시락|밀키트)$/;
  function setMine(rows) { DB = {}; (rows || []).forEach(function (r) { DB[norm(r.name)] = { name: r.name, one: { p: +r.p, c: +r.c, f: +r.f }, g: +r.g || 0, u: {} }; }); }
  function find(name) {
    var k = norm(name), i; if (!k) return null;
    if (DB && DB[k]) return { food: DB[k] }; if (ALIAS[k]) return { food: ALIAS[k] }; if (ASK.test(k)) return null;
    /* 우리말 음식 이름은 뒤가 본 이름이라 뒤에서부터 맞춘다: 매콤닭가슴살 → 닭가슴살 */
    for (i = 1; k.length - i >= 2; i++) { var t = k.slice(i); if (DB && DB[t]) return { food: DB[t], near: true }; if (ALIAS[t] && (ZERO.indexOf(t) < 0 || t.length > 3)) return { food: ALIAS[t], near: true }; }
    if (/[을를]$/.test(k)) return find(k.slice(0, -1));   // 「순대를 4알」
    return /밥$/.test(k) ? { food: ALIAS['밥'], near: true } : null;
  }
  function num(s) { s = s.trim(); if (NUM[s]) return NUM[s]; var a = s.split('/'); return a[1] ? (+a[1] ? a[0] / a[1] : 0) : +s; }
  /* 양을 나타내는 말을 뗀다 */
  function qty(s) {
    var m; s = s.trim();
    if ((m = LEAD.exec(s)) && !QTY.test(s)) return { name: m[3], n: num(m[1]), u: m[2] };
    if ((m = QTY.exec(s)) && m[1]) return { name: m[1], n: num(m[2]) + (m[4] ? .5 : 0), u: m[3] };
    if ((m = BARE.exec(s)) && m[1].trim()) return { name: m[1], n: num(m[2]), u: '' };
    m = s.split(/\s+/); if (m.length > 1) { if (SOME[m[m.length - 1]]) return { name: m.slice(0, -1).join(' '), n: SOME[m[m.length - 1]], u: '?' }; if (SOME[m[0]]) return { name: m.slice(1).join(' '), n: SOME[m[0]], u: '?' }; }
    return { name: s, n: 1, u: '?' };
  }
  function item(q) {
    var hit = find(q.name), out = { text: q.name.trim() }; if (!hit) { out.unknown = true; return out; }
    var f = hit.food, u = (q.u || '').toLowerCase(), g; u = SAME[u] || u; if (u === 'kg') { q.n *= 1000; u = 'g'; }
    out.name = f.name; out.near = hit.near; out.guess = u === '?';
    if (f.one) { var k = u === 'g' ? (f.g ? q.n / f.g : 1) : q.n; if (u === 'g' && !f.g) out.guess = true; out.p = f.one.p * k; out.c = f.one.c * k; out.f = f.one.f * k; out.g = f.g ? Math.round(f.g * k) : 0; return out; }
    if (f.rice && u === '공기') { g = f.g; out.bowl = 210 * q.n; } else if (u === 'g') g = q.n; else if (f.u[u]) g = f.u[u] * q.n; else if (u === '' && (f.u.개 || f.u.공기)) g = (f.u.공기 || f.u.개) * q.n; else if (GEN[u]) g = GEN[u] * q.n; else if (PIECE[u]) { g = piece(f, u, q.n) * q.n; out.guess = true; } else g = f.g * q.n;
    out.g = Math.round(g); out.p = f.p * g / 100; out.c = f.c * g / 100; out.f = f.f * g / 100; if (f.rice) { out.rice = f.rice * g / f.g; if (out.bowl != null) setRice(out, out.bowl); } return out;
  }
  /* 밥이 든 음식(비빔밥·포케 등)에 밥 양을 따로 적으면 더하지 않고 그 안의 밥을 그 양으로 바꾼다 */
  function setRice(x, g, r) {
    var w = ALIAS['밥'], v = r || { p: w.p * g / 100, c: w.c * g / 100, f: w.f * g / 100 };
    ['p', 'c', 'f'].forEach(function (k) { x[k] = Math.max(0, x[k] - w[k] * x.rice / 100) + v[k]; });
    x.g = Math.round(x.g - x.rice + g); x.rice = 0; x.guess = true; x.name += ' (밥 ' + (g ? Math.round(g) + 'g' : '없이') + ')';
  }
  function mixRice(a) {
    a.forEach(function (x, i) {
      if (x.unknown || !/^(밥|현미밥|잡곡밥)$/.test(x.name) || x.near || /^추가밥/.test(x.text)) return;
      var d = a.slice(0, i).reverse().concat(a.slice(i + 1)).filter(function (y) { return y.rice; })[0];
      if (d) { setRice(d, x.g, x); x.gone = true; } else if (!x.g) x.gone = true;
    });
    return a.filter(function (x) { return !x.gone; });
  }
  /* 쉼표 없이 이어 쓴 글: 「계란 2개 아보카도 반 개 커피」 */
  function chunk(s) {
    s = s.trim(); if (!s) return []; if (/(없이|빼고|제외|안\s*먹\S*|안먹\S*|못\s*먹\S*)$/.test(s)) return [];
    s = s.replace(/\s*(먹었\S*|먹음|마심|마셨\S*|추가|(구워|삶아|볶아|데쳐|쪄)\S*)$/, ''); if (!s) return [];
    var q = qty(s), w, i, j; if (find(q.name) && !find(q.name).near) return [item(q)];
    w = s.split(/\s+/);
    if (w.length > 1) {   // 「삼겹살 포케」·「연어 덮밥」은 두 접시가 아니라 한 그릇이다
      var o = qty(s), ow = o.name.trim().split(/\s+/), od = ow.length > 1 && find(ow[ow.length - 1]), oh = ow.length > 1 && find(ow.slice(0, -1).join(' '));
      if (od && !od.near && od.food.rice && oh && !oh.near && oh.food.p >= 12) { var one = item({ name: ow[ow.length - 1], n: o.n, u: o.u }); one.text = o.name.trim(); one.near = true; return [one]; }
    }
    for (i = w.length - 1; i > 0; i--) for (j = 0; j < 2; j++) {   // 앞토막이 표에 그대로 있는 이름일 때만 가른다
      var a = w.slice(0, i).join(' '); if (j) { if (!/[와과]$/.test(a)) continue; a = a.slice(0, -1); }
      var h = qty(a), x = find(h.name), rest = w.slice(i).join(' '); if (!x || x.near) continue;
      if (h.u === '?' && !j) { if (qty(a + ' ' + w[i]).u !== '?' || (w[i + 1] && qty(w.slice(0, i + 2).join(' ')).name === a)) continue; var r = qty(rest), y = find(r.name); if (!y || (y.near && !chunk(rest).some(function (z) { return !z.near && !z.unknown; }))) continue; }
      return [item(h)].concat(chunk(rest));
    }
    return [item(q)];
  }
  /* 「회(연어, 광어, 방어)」: 괄호 안은 종류일 뿐이라 한 접시를 나눠 센다. 양을 따로 적었으면 적은 대로 센다 */
  function split(head, inner) {
    var h = chunk(head), a = inner.split(/[,、·+&]/).map(function (x) { return x.trim(); }).filter(Boolean), last = h[h.length - 1];
    if (last && last.rice && a.some(function (x) { return /밥/.test(x); }) && !a.some(function (x) { return chunk(x).some(function (z) { return z.p >= 10; }); })) return h.concat([].concat.apply([], a.map(chunk)));   // 「육회비빔밥(밥 반 공기, 고추장 조금)」
    if (!last || last.unknown || a.some(function (x) { return qty(x).u !== '?'; })) return h.slice(0, -1).concat([].concat.apply([], a.map(chunk)));
    var each = last.g / a.length;
    return h.slice(0, -1).concat(a.map(function (x) { var ok = find(x) && !find(x).near, r = item({ name: ok ? x : last.name, n: each, u: 'g' }); r.text = x; r.near = !ok; r.guess = true; return r; }));
  }
  function parse(text) {
    var kept = [], s = String(text || '').replace(/(\d),(\d{3})/g, '$1$2');
    /* 밥 양을 적는 여러 꼴을 「밥 N공기」로 맞춘다: 공기 1/2, 밥 반만, 밥 1/2, 밥 빼고, 밥 반 공기 추가 */
    var A = '(^|[\\s,(\\n])', Z = '\\s*만?\\s*(?:먹\\S*|넣\\S*)?(?=\\s*(?:$|[,)\\n]))', Q = '(절반|반|\\d+(?:\\.\\d+)?(?:\\/\\d+)?)';
    var half = function (_, h, q) { return h + '밥 ' + (q === '절반' ? '반' : q) + '공기'; };
    s = s.replace(new RegExp(A + '(?:밥\\s*)?공기\\s*' + Q + Z, 'g'), half).replace(new RegExp(A + '밥[은을]?\\s*' + Q + '(?:\\s*공기)?' + Z, 'g'), half);
    s = s.replace(new RegExp(A + '밥[은을]?\\s*(?:없이|빼고|뺌|제외|안\\s*먹[^\\s,)]*)', 'g'), '$1, 밥 0g, ').replace(new RegExp(A + '밥(\\s*' + N + '\\s*공기)?\\s*추가', 'g'), '$1, 추가밥$2, ');
    s = s.replace(/([^,、·+&\n;()]+)\(([^()]*[,、·+&][^()]*)\)/g, function (_, h, x) { kept.push(split(h, x)); return ',\u0001' + (kept.length - 1) + ','; });
    s = s.replace(/[(\[]([^()[\]]*)[)\]]/g, function (_, x) { return new RegExp('^\\s*(약\\s*)?' + N + '\\s*(' + UNITS + ')\\s*$', 'i').test(x) ? ' ' + x.replace('약', '') + ' ' : ',' + x + ','; }).replace(/[()[\]]/g, ' ');
    s = s.replace(/(아주\s*|엄청\s*)?(큰\s*)?(테이블\s*|밥\s*)?(스푼|숟갈|숟가락)/g, function (m, a, b, c, d) { return (a || b || c ? ' ' : '') + d; }).replace(/\s(스푼|숟갈|숟가락|큰술|작은술)\s*(\d+(?:\.\d+)?)(?=\s*(,|$))/g, ' $2$1');
    s = s.replace(/(\S)(이랑|랑|하고)\s+/g, '$1, ').replace(/\s(그리고|및|밑)\s/g, ',');
    return mixRice([].concat.apply([], s.split(/[,、·+&\n;]|\/(?!\d)|\.\s/).map(function (x) { var k = /^\s*\u0001(\d+)\s*$/.exec(x); return k ? kept[+k[1]] : chunk(x); })));
  }
  function sum(a) { return a.reduce(function (t, x) { return { p: t.p + (x.p || 0), c: t.c + (x.c || 0), f: t.f + (x.f || 0) }; }, { p: 0, c: 0, f: 0 }); }

  /* 하루 권장. 지방은 움직이는 날에도 같은 양으로 둔다(탄수만 더함) */
  function day(cfg, kg, active) { var p = Math.round(cfg.protein * kg); return { p: p, c: active ? cfg.carbActive : cfg.carb, f: Math.round((cfg.kcal - 4 * p - 4 * cfg.carb) / 9) }; }
  /* 끼니 하나의 양. 적은 글만으로 센다 */
  function meal(m) {
    var a = parse(m.text), t = sum(a), miss = a.filter(function (x) { return x.unknown; });
    t.items = a; t.miss = miss; return t;
  }
  var MAIN = ['아침', '점심', '저녁'];
  function next(d, meals, hour) {
    var done = {}, all = meals.map(function (m) { done[m.slot] = 1; return meal(m); }), ate = sum(all), last = -1;
    MAIN.forEach(function (s, i) { if (done[s]) last = i; });
    var from = Math.max(last + 1, hour >= 16 ? 2 : hour >= 11 ? 1 : 0), left = MAIN.length - from, out = { ate: ate, meals: all, slot: MAIN[from] || '', skipped: MAIN.slice(0, from).filter(function (s) { return !done[s]; }) };
    if (hour >= 22 && last < 2) { out.late = true; }
    var one = function (k, lo, over) { return Math.round(Math.max(lo, Math.min((d[k] - ate[k]) / Math.max(1, left), d[k] / 3 * over))); };
    out.left = { p: Math.round(d.p - ate.p), c: Math.round(d.c - ate.c), f: Math.round(d.f - ate.f) };
    out.want = left ? { p: one('p', 30, 1.3), c: one('c', 15, 1.3), f: one('f', 24, 1.3) } : null;   // 앞에서 많이 먹었어도 한 끼를 굶게 하지 않고, 빠진 기록 때문에 한 끼가 너무 커지지도 않게
    return out;
  }
  var SRC = [['닭가슴살', '닭가슴살'], ['연어', '연어구이'], ['목살', '돼지 목살'], ['소안심', '소고기 안심'], ['고등어', '고등어구이'], ['두부', '두부'], ['닭다리살', '닭다리살'], ['계란', '계란']];
  var RICE = [[0, ''], [1 / 3, '밥 3분의 1공기'], [.5, '밥 반 공기'], [2 / 3, '밥 3분의 2공기'], [1, '밥 한 공기']];
  var FAT = [['올리브유', 14, '올리브유 1큰술'], ['아보카도', 70, '아보카도 반 개'], ['견과류', 25, '견과류 한 줌']];
  function add(t, n, g) { var f = ALIAS[n]; return { p: t.p + f.p * g / 100, c: t.c + f.c * g / 100, f: t.f + f.f * g / 100 }; }
  /* 권장량에 맞는 한 끼 예시들. 채소 한 접시(150g)는 늘 넣는다 */
  function menus(w) {
    return SRC.map(function (s) {
      var base = add({ p: 0, c: 0, f: 0 }, '양상추', 150), r = RICE.reduce(function (a, b) { return Math.abs(base.c + ALIAS['밥'].c * 2.1 * b[0] - w.c) < Math.abs(base.c + ALIAS['밥'].c * 2.1 * a[0] - w.c) ? b : a; });
      var t = add(base, '밥', 210 * r[0]), f = ALIAS[s[0]], g = (w.p - t.p) / f.p * 100, x = [], egg = s[0] === '계란', step = egg ? 50 : 10;
      g = Math.max(step, Math.round(g / step) * step); if (g > (s[0] === '두부' ? 300 : egg ? 200 : 220)) g = s[0] === '두부' ? 300 : egg ? 200 : 220;
      t = add(t, s[0], g);
      FAT.forEach(function (o) { if (x.length < 2 && w.f - t.f > 7) { t = add(t, o[0], o[1]); x.push(o[2]); } });
      return { key: s[0], main: s[1] + ' ' + (egg ? g / 50 + '개' : g + 'g'), rice: r[1], extra: x, t: t };
    }).filter(function (m) { return Math.abs(m.t.p - w.p) <= 8 && Math.abs(m.t.f - w.f) <= 12 && Math.abs(m.t.c - w.c) <= 15; });
  }
  return { parse: parse, sum: sum, day: day, meal: meal, next: next, menus: menus, setMine: setMine, norm: norm, find: find };
})();
if (typeof module !== 'undefined') module.exports = Plan;
