/* 화면 코드. 개인 기록과 열쇠는 여기 두지 않는다. 열쇠는 #t= 주소로 한 번 열면 이 휴대폰에만 저장된다 */
var API = 'https://script.google.com/macros/s/AKfycbyIppGJgtOWlg1U2HaP6KzDki6Kv0QO970d5mSkH9CwLDiBjh1l3RbUK9Pbrz1zqiYN/exec';
if (location.hostname === '127.0.0.1') API = '/api';
var TARGET, BAND, GOAL, PROFILE, PLAN;   // 개인 기준은 서버에서 받는다(이 파일은 공개된다)
var NAME = { run: '러닝', climb: '클라이밍', bar: '철봉' }, FEEL = { light: '가벼움', normal: '보통', heavy: '무거움' };
var SLOT = ['아침', '점심', '저녁', '간식'];
var TOKEN = (function () {
  var m = /[#&]t=([^&]+)/.exec(location.hash);
  if (m) { localStorage.setItem('mw_token', decodeURIComponent(m[1])); history.replaceState(null, '', location.pathname); }
  return localStorage.getItem('mw_token') || '';
})();
var S = { weights: [], meals: [], workouts: [], strength: [], foods: [], menu: 0, tab: 'today', day: today(), range: 28, more: 60, photos: {}, state: 'load' };
var F = null;   // 열려 있는 적는 창 { t: 탭, v: 값 }
var $ = function (id) { return document.getElementById(id); };
function today() { return new Date(Date.now() + 324e5).toISOString().slice(0, 10); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function f1(n) { return Number(n).toFixed(1); }
function kday(d) { return +d.slice(5, 7) + '월 ' + +d.slice(8) + '일 ' + '일월화수목금토'[new Date(d + 'T00:00:00Z').getUTCDay()]; }
function sday(d, y) { return (y ? d.slice(2, 4) + '/' : '') + +d.slice(5, 7) + '/' + +d.slice(8); }
function uid() { return Array.from(crypto.getRandomValues(new Uint8Array(16)), function (b) { return b.toString(16).padStart(2, '0'); }).join(''); }
function toast(m) { var t = $('toast'); t.textContent = m; t.style.display = 'block'; clearTimeout(t.h); t.h = setTimeout(function () { t.style.display = 'none'; }, 2600); }
function call(fn) {
  return fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ token: TOKEN, fn: fn, args: [].slice.call(arguments, 1) }) })
    .then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) throw new Error(j.error === 'unauthorized' ? '열쇠가 맞지 않아요' : j.error); return j.result; });
}
function byDate(a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.createdAt < b.createdAt ? -1 : 1; }
function load() {
  if (!TOKEN) { S.state = 'key'; return draw(); }
  call('getAll').then(function (d) {
    ['weights', 'meals', 'workouts', 'strength', 'foods'].forEach(function (k) { S[k] = (d[k] || []).sort(byDate); }); Plan.setMine(S.foods);
    TARGET = d.settings.target; BAND = d.settings.band; GOAL = d.settings.goal; PROFILE = d.settings.profile; PLAN = d.settings.plan;
    S.state = 'ok'; draw();
  }).catch(function (e) { if (S.state !== 'ok') { S.state = 'err'; S.err = e.message; draw(); } else toast('새로 불러오지 못했어요'); });
}

/* ---------- 그래프 ---------- */
function chart(from, to, H, line) {
  var pts = Calc.between(S.weights, from, to).map(function (w) { return { d: w.date, v: +w.kg }; }), n = Math.max(1, Calc.diff(from, to));
  if (!pts.length) return '<p class="t15">이 기간에는 몸무게 기록이 없어요</p>';
  var hi = Math.max.apply(null, pts.map(function (p) { return p.v; }).concat(TARGET + 1)) + .4, lo = Math.min.apply(null, pts.map(function (p) { return p.v; }).concat(TARGET - BAND)) - .3;
  var X = function (d) { return 28 + Calc.diff(from, d) * 300 / n; }, Y = function (v) { return 6 + (hi - v) * (H - 30) / (hi - lo); };
  var s = '<rect x="28" y="' + Y(TARGET + BAND) + '" width="300" height="' + (Y(TARGET - BAND) - Y(TARGET + BAND)) + '" opacity=".12"/><line x1="28" x2="328" y1="' + Y(TARGET) + '" y2="' + Y(TARGET) + '" stroke="#17322B" stroke-width="1.5" stroke-dasharray="4 4"/><text x="0" y="' + (Y(TARGET) + 4) + '">' + TARGET + '</text>';
  var top = Math.floor(hi); if (Y(TARGET) - Y(top) > 16) s += '<text x="0" y="' + (Y(top) + 4) + '">' + top + '</text>';
  pts.forEach(function (p) { s += '<circle cx="' + X(p.d) + '" cy="' + Y(p.v) + '" r="' + (n > 200 ? 3 : 2.5) + '" opacity=".45"/>'; });
  var seg = [], end = null, flush = function () { if (seg.length > 1) s += '<polyline fill="none" stroke="' + line + '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" points="' + seg.join(' ') + '"/>'; seg = []; };
  pts.forEach(function (p, i) { if (i && Calc.diff(pts[i - 1].d, p.d) > 7) flush(); var a = Calc.avg7(S.weights, p.d); if (a == null) flush(); else { seg.push(X(p.d) + ',' + Y(a)); end = [X(p.d), Y(a)]; } });
  flush(); if (end) s += '<circle cx="' + end[0] + '" cy="' + end[1] + '" r="5" style="fill:' + line + '"/>';
  s += '<text x="28" y="' + (H - 1) + '">' + sday(from, n > 200) + '</text><text x="328" y="' + (H - 1) + '" text-anchor="end">' + (to === today() ? '오늘' : sday(to)) + '</text>';
  return '<svg viewBox="0 0 334 ' + H + '" fill="#17322B" role="img" aria-label="몸무게 그래프. 값은 전체 기록에 있어요" data-from="' + from + '" data-n="' + n + '">' + s + '<line class="cur" y1="4" y2="' + (H - 18) + '" stroke="#17322B" visibility="hidden"/></svg><div class="t12 tip" style="min-height:16px;margin-top:4px"></div>';
}
function tip(e) {
  var g = e.target.closest && e.target.closest('svg[data-from]'); if (!g) return;
  var r = g.getBoundingClientRect(), x = (e.clientX - r.left) * 334 / r.width, n = +g.dataset.n, d = Calc.addDays(g.dataset.from, Math.round((x - 28) * n / 300)), best = null;
  Calc.between(S.weights, g.dataset.from, Calc.addDays(g.dataset.from, n)).forEach(function (w) { if (!best || Math.abs(Calc.diff(w.date, d)) < Math.abs(Calc.diff(best.date, d))) best = w; });
  if (!best) return; var c = g.querySelector('.cur'), cx = 28 + Calc.diff(g.dataset.from, best.date) * 300 / n, a = Calc.avg7(S.weights, best.date);
  c.setAttribute('x1', cx); c.setAttribute('x2', cx); c.setAttribute('visibility', 'visible');
  g.nextElementSibling.textContent = sday(best.date, n > 200) + '  ' + f1(best.kg) + 'kg' + (a ? ' · 7일 평균 ' + f1(a) + 'kg' : '');
}

/* ---------- 화면 ---------- */
function gap(v) { v = +f1(v); var d = v - TARGET; return Math.abs(d) <= BAND + 1e-9 ? ['기준 범위', '안에 있음'] : d > 0 ? ['기준 ' + TARGET + '까지', f1(d) + 'kg'] : ['기준 ' + TARGET + '보다', f1(-d) + 'kg 낮음']; }
var L3 = [['단백질', 'p'], ['탄수', 'c'], ['지방', 'f']];
function marks(m) { var t = Plan.meal(m); return t.items.some(function (x) { return !x.unknown; }) ? L3.map(function (x) { return x[0] + ' ' + Math.round(t[x[1]]) + 'g'; }).join(' · ') : ''; }
/* 그날의 권장량: 그날까지의 몸무게와 그날 운동으로 정한다 */
function dayPlan(d) {
  var w = S.weights.filter(function (x) { return x.date <= d; }).pop() || S.weights[0]; if (!PLAN || !w) return null;
  return Plan.day(PLAN, Calc.avg7(S.weights, d) || +w.kg, (d === today() && localStorage.getItem('mw_active') === d) || S.workouts.some(function (x) { return x.date === d && x.type !== 'bar'; }));
}
function ateOn(d, skip) { return Plan.sum(S.meals.filter(function (m) { return m.date === d && m.id !== skip; }).map(function (m) { return Plan.meal(m); })); }
function bars(ate, d) { return '<div class="bar t12"><span></span><span></span><span>먹은 양 / 권장량</span><span>충족률</span></div>' + L3.map(function (x) { var a = Math.round(ate[x[1]]), t = d[x[1]], r = Math.round(a * 100 / t); return '<div class="bar"><span>' + x[0] + '</span><i><b style="width:' + Math.min(100, r) + '%"></b></i><span>' + a + ' / ' + t + 'g</span><span class="pc">' + r + '%</span></div>'; }).join(''); }
function pic(m) { return m.photoId ? (S.photos[m.photoId] ? '<img class="pic" alt="" src="' + S.photos[m.photoId] + '">' : '<span class="pic" data-ph="' + esc(m.photoId) + '">사진</span>') : '<span class="pic">' + esc(m.slot) + '</span>'; }
/* 다음 끼니와 오늘 권장량. 먹은 것은 평가하지 않고 남은 양만 보인다 */
function active() { return localStorage.getItem('mw_active') === S.day || S.workouts.some(function (w) { return w.date === S.day && w.type !== 'bar'; }); }
function lack(names) { return names.map(function (n) { return '<div class="note"><span>「' + esc(n) + '」은(는) 표에 없어서 빠졌어요</span><button class="b w" data-a="open" data-t="Foods" data-name="' + esc(n) + '">영양 적기</button></div>'; }).join(''); }
function vNext() {
  var d = dayPlan(S.day); if (!d) return '';
  if (S.day !== today()) return S.meals.some(function (m) { return m.date === S.day; }) ? '<section class="card d"><h2 style="margin-bottom:6px">이날 누적</h2>' + bars(ateOn(S.day), d) + '</section>' : '';
  var on = active(), ms = S.meals.filter(function (m) { return m.date === S.day; }), n = Plan.next(d, ms, new Date(Date.now() + 324e5).getUTCHours());
  var L = L3, h = '<section class="card d" id="next">';
  if (n.want && !n.late) {
    var all = Plan.menus(n.want), used = ms.map(function (m) { return Plan.parse(m.text).map(function (x) { return x.name; }).join(); }).join(), fresh = all.filter(function (m) { return used.indexOf(m.key) < 0; }), list = fresh.concat(all.filter(function (m) { return fresh.indexOf(m) < 0; })), m = list[S.menu % (list.length || 1)];
    h += '<div class="row"><h2>' + n.slot + '은 이만큼</h2><span class="t12">어림값 · 익힌 무게</span></div><div class="w3">' + L.map(function (x) { return '<div><div class="t12">' + x[0] + '</div><div class="n34">' + n.want[x[1]] + '<small style="font-size:17px">g</small></div></div>'; }).join('') + '</div>';
    if (m) h += '<div class="menu">' + [m.main].concat(m.rice || [], '채소 한 접시', m.extra).join(', ') + '</div><div class="row"><span class="t15">채소와 단백질 먼저, ' + (m.rice ? '밥은 마지막에' : '밥은 이번엔 빼고') + '</span>' + (list.length > 1 ? '<button class="b w" data-a="menu">다른 예</button>' : '') + '</div>';
  } else h += '<h2>' + (n.late ? '저녁을 먹었다면 적어 주세요' : '오늘 끼니를 다 적었어요') + '</h2>' + (!n.late && n.left.p >= 15 ? '<p class="t15" style="margin:8px 0 0">더 먹는다면 단백질 ' + n.left.p + 'g쯤이에요. 계란 ' + Math.max(1, Math.round(Math.min(n.left.p, 28) / 6.7)) + '개부터가 가벼워요.</p>' : '');
  h += '<h2 style="font-size:17px;margin:18px 0 6px">오늘 누적</h2>' + bars(n.ate, d);
  if (n.skipped.length && !n.late) h += '<div class="note"><span>' + n.skipped.join('·') + ' 기록이 없어요. 먹었다면 적어 주세요. 그만큼 다시 계산해요.</span></div>';
  var miss = [], blank = []; ms.forEach(function (m) { var t = Plan.meal(m); t.miss.forEach(function (x) { if (miss.indexOf(x.text) < 0) miss.push(x.text); }); if (!t.items.length) blank.push(m.slot); });
  if (blank.length) h += '<div class="note"><span>' + blank.join('·') + '은 음식 이름이 없어서 빠졌어요. 이름과 양을 적으면 더해져요.</span></div>';
  return h + lack(miss.slice(0, 3)) + '<button class="b w full" data-a="active" aria-pressed="' + on + '">' + (on ? '✓ 클라이밍·러닝 하는 날로 계산 중' : '오늘 클라이밍·러닝 가요') + '</button></section>';
}
function est() {
  var a = Plan.parse(F.v.text), d = dayPlan(F.v.date), o = ateOn(F.v.date, F.v.id), ok = a.filter(function (x) { return !x.unknown; }), t = Plan.sum(ok);
  var all = Plan.sum([o, t]), cum = d && all.p + all.c + all.f > 0 ? '<div class="cum"><b>' + (F.v.date === today() ? '오늘' : '이날') + ' 누적' + (ok.length ? ' · 이 끼니까지' : '') + '</b>' + bars(all, d) + '</div>' : '';
  return (ok.length ? '<b>이 끼니 단백질 ' + Math.round(t.p) + 'g · 탄수 ' + Math.round(t.c) + 'g · 지방 ' + Math.round(t.f) + 'g</b><br>' + ok.map(function (x) { return esc((x.near ? x.text + ' → ' : '') + x.name) + (x.g ? ' ' + x.g + 'g' : '') + (x.guess ? '(양은 짐작)' : ''); }).join(', ') : '') + lack(a.filter(function (x) { return x.unknown; }).map(function (x) { return x.text; })) + cum;
}
function vToday() {
  var d = S.day, a = Calc.avg7(S.weights, d), w = S.weights.filter(function (x) { return x.date === d; })[0], recent = Calc.between(S.weights, Calc.addDays(d, -6), d), last = recent[recent.length - 1];
  var h = '<div class="hd"><h1>' + (d === today() ? '오늘' : '지난 기록') + '</h1><div class="day"><button data-a="day" data-n="-1" aria-label="하루 전">‹</button>' + kday(d) + '<button data-a="day" data-n="1" aria-label="다음 날"' + (d >= today() ? ' disabled' : '') + '>›</button></div></div><section class="card o">';
  if (last) { var v = a == null ? +last.kg : a, g = gap(v);
    h += '<div class="row" style="align-items:flex-end;flex-wrap:wrap"><div><div class="t12">' + (a == null ? '최근 몸무게 · 7일 평균은 3일 적으면 나와요' : '최근 7일 평균') + '</div><div class="big">' + f1(v) + '<small>kg</small></div></div><div style="text-align:right"><div class="t12">' + g[0] + '</div><div class="' + (g[1].length > 6 || g[1] === '안에 있음' ? '' : 'n34') + '" style="font-weight:800' + (g[1].length > 6 || g[1] === '안에 있음' ? ';font-size:22px' : '') + '">' + g[1] + '</div></div></div><div style="margin:12px 0">' + chart(Calc.addDays(d, -27), d, 120, '#17322B') + '</div>';
  } else h += '<h2 style="margin-bottom:14px">' + (d === today() ? '오늘 몸무게를 적어 주세요' : '이 주에는 몸무게가 없어요') + '</h2>';
  h += '<div class="row"><span class="t15">' + (w ? '이날 <b>' + f1(w.kg) + 'kg</b>' : '이날은 아직 안 적었어요') + '</span><button class="b" data-a="open" data-t="Weights"' + (w ? ' data-id="' + esc(w.id) + '"' : '') + '>몸무게 ' + (w ? '고치기' : '적기') + '</button></div></section>' + vNext();
  var ms = S.meals.filter(function (m) { return m.date === d; }).sort(function (x, y) { return SLOT.indexOf(x.slot) - SLOT.indexOf(y.slot); });
  h += '<section class="card s"><h2 style="margin-bottom:6px">먹은 것</h2>' + ms.map(function (m) { return '<button class="meal" data-a="open" data-t="Meals" data-id="' + esc(m.id) + '">' + pic(m) + '<span><b>' + esc(m.slot) + '</b> <span class="t15">' + esc(m.text) + '</span><span class="t12" style="display:block">' + marks(m) + '</span></span><span>›</span></button>'; }).join('');
  h += '<div class="two">' + SLOT.filter(function (s) { return s === '간식' || !ms.some(function (m) { return m.slot === s; }); }).map(function (s) { return '<button data-a="open" data-t="Meals" data-slot="' + s + '">' + s + '<span class="plus">+</span></button>'; }).join('') + '</div><button class="b w full" data-a="open" data-t="Ask">식단 상담하기</button></section>';
  h += '<section class="card m"><div class="row"><h2>' + (Calc.weekStart(d) === Calc.weekStart(today()) ? '이번 주 운동' : '그 주 운동') + '</h2><button class="b" data-a="open" data-t="Workouts">운동 적기</button></div><div class="w3">' + Object.keys(GOAL).map(function (k) {
    var n = Calc.weekCount(S.workouts, k, d), p = ''; for (var i = 0; i < Math.max(n, GOAL[k]); i++) p += i < n ? '<i class="f">✓</i>' : '<i></i>';
    return '<button data-a="open" data-t="Workouts" data-type="' + k + '"><b>' + NAME[k] + '</b><span class="pips">' + p + '</span><span class="t12">' + n + ' / ' + GOAL[k] + '회</span></button>'; }).join('') + '</div></section>';
  return h;
}
function stat(kind, key, label, unit) {
  var r = S.strength.filter(function (x) { return x.kind === kind && x[key] !== ''; }), a = r[r.length - 1], b = r[r.length - 2];
  return '<div><div class="t12">' + label + '</div>' + (a ? '<div class="n34">' + esc(a[key]) + unit + '</div><div class="t12">' + sday(a.date, 1) + (b ? '<br>지난번 ' + esc(b[key]) + unit : '') + '</div>' : '<div class="t15">아직 없어요</div>') + '</div>';
}
function vBack() {
  var t = today(), from = S.range ? Calc.addDays(t, 1 - S.range) : (S.weights[0] || { date: t }).date, wk = S.range === 84 ? 12 : 4, h = '';
  h += '<div class="hd"><h1>돌아보기</h1></div><div class="seg top">' + [[28, '4주'], [84, '12주'], [0, '전체']].map(function (x) { return '<button data-a="range" data-n="' + x[0] + '" class="' + (S.range === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>';
  h += '<section class="card s"><h2>몸무게</h2><div class="t12" style="margin:4px 0 10px">점은 그날 값, 선은 7일 평균 (kg)</div>' + chart(from, t, 150, '#2E7D5B') + '</section>';
  h += '<section class="card d"><div class="row"><h2>힘은 그대로인가</h2><button class="b w" data-a="open" data-t="Strength">적기</button></div><div class="w3" style="grid-template-columns:1fr 1fr">' + stat('pullmax', 'reps', '풀업 최대', '개') + stat('inbody', 'muscle', '골격근량', 'kg') + '</div></section>';
  h += '<section class="card m"><h2>주마다</h2><table><tr><th>주</th><th>단백질 충족률</th><th>러닝</th><th>클라이밍</th><th>철봉</th></tr>';
  for (var i = 0; i < wk; i++) { var s = Calc.addDays(Calc.weekStart(t), -7 * i), ms = {}; Calc.between(S.meals, s, Calc.addDays(s, 6)).forEach(function (m) { if (marks(m)) ms[m.date] = 1; }); ms = Object.keys(ms).map(function (x) { var p = dayPlan(x); return p ? ateOn(x).p * 100 / p.p : 0; }); h += '<tr><td>' + sday(s) + '~</td><td>' + (ms.length ? Math.round(Calc.mean(ms)) + '%' : '–') + '</td>' + Object.keys(GOAL).map(function (k) { return '<td>' + Calc.weekCount(S.workouts, k, s) + '</td>'; }).join('') + '</tr>'; }
  var g = Calc.feelGroups(S.workouts, S.weights);
  h += '</table><div class="t12" style="margin-top:8px">충족률은 먹은 것을 적은 날의 하루 평균</div></section><section class="card s"><h2>클라이밍 때 몸 느낌</h2>' + (g.length ? '<table><tr><th>느낌</th><th>횟수</th><th>그날 몸무게 평균</th></tr>' + g.map(function (x) { return '<tr><td>' + FEEL[x.feel] + '</td><td>' + x.n + '</td><td>' + f1(x.kg) + 'kg</td></tr>'; }).join('') + '</table>' : '<p class="t15" style="margin:8px 0 0">클라이밍한 날 몸무게와 느낌을 같이 적으면, 같은 느낌이 3번 쌓였을 때부터 보여요.</p>') + '</section>';
  return h;
}
function desc(t, r) {
  if (t === 'Weights') return ['몸무게', f1(r.kg) + 'kg'];
  if (t === 'Meals') return [r.slot, r.text || (r.photoId ? '사진' : '적은 것 없음')];
  if (t === 'Strength') return r.kind === 'pullmax' ? ['풀업 최대', r.reps + '개'] : ['인바디', '골격근 ' + r.muscle + 'kg' + (r.fatPct ? ' · 체지방 ' + r.fatPct + '%' : '')];
  if (t === 'Foods') return ['내 음식', r.name + ' · 단백질 ' + r.p + 'g'];
  return [NAME[r.type], r.type === 'run' ? r.km + 'km' + (r.minutes ? ' · ' + r.minutes + '분' : '') : r.type === 'climb' ? [r.minutes && r.minutes + '분', FEEL[r.feel]].filter(Boolean).join(' · ') || '했음' : (r.barKind === 'ilv' ? 'ILV ' + r.amount + '초' : '풀업 ' + r.amount + '개') + ' × ' + r.sets + '세트'];
}
function vAll() {
  var a = []; [['Weights', 'weights'], ['Meals', 'meals'], ['Workouts', 'workouts'], ['Strength', 'strength'], ['Foods', 'foods']].forEach(function (x) { S[x[1]].forEach(function (r) { a.push([x[0], r]); }); });
  a.sort(function (x, y) { return -byDate(x[1], y[1]); }); var h = '<div class="hd"><h1>전체 기록</h1></div>', d = '';
  a.slice(0, S.more).forEach(function (x) { if (x[1].date !== d) { h += (d ? '</section>' : '') + '<section class="card s"><h2>' + (x[1].date.slice(0, 4) !== today().slice(0, 4) ? x[1].date.slice(0, 4) + '년 ' : '') + kday(x[1].date) + '</h2>'; d = x[1].date; } var t = desc(x[0], x[1]); h += '<button class="li" data-a="open" data-t="' + x[0] + '" data-id="' + esc(x[1].id) + '"><b>' + esc(t[0]) + '</b><span>' + esc(t[1]) + ' ›</span></button>'; });
  return h + (d ? '</section>' : '<p class="t15">아직 기록이 없어요</p>') + (a.length > S.more ? '<button class="b w full" data-a="more">더 보기</button>' : '');
}
function draw() {
  $('nav').style.display = S.state === 'ok' ? '' : 'none';
  if (S.state !== 'ok') { $('app').innerHTML = S.state === 'load' ? '<p class="t15" style="padding:40vh 0;text-align:center">불러오는 중…</p>' : '<section class="card s" style="margin-top:30vh"><h2>' + (S.state === 'key' ? '열쇠가 필요해요' : '불러오지 못했어요') + '</h2><p class="t15">' + (S.state === 'key' ? '받은 전용 주소로 한 번 열면 이 휴대폰에 저장돼요. 홈 화면에 추가한 뒤 이 화면이 나오면 아래에 열쇠를 붙여 넣어 주세요.' : esc(S.err)) + '</p>' + (S.state === 'key' ? '<input class="fld" id="key" type="password" autocomplete="off" aria-label="열쇠"><button class="b full" data-a="key">저장</button>' : '<button class="b full" data-a="reload">다시 불러오기</button>') + '</section>'; return; }
  $('app').innerHTML = S.tab === 'today' ? vToday() : S.tab === 'back' ? vBack() : vAll();
  $('nav').innerHTML = [['today', '오늘'], ['back', '돌아보기'], ['all', '전체 기록']].map(function (x) { return '<button data-a="tab" data-n="' + x[0] + '" class="' + (S.tab === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('');
  document.querySelectorAll('[data-ph]').forEach(function (el) { getPhoto(el.dataset.ph).then(function (u) { if (el.isConnected) el.outerHTML = '<img class="pic" alt="" src="' + u + '">'; }).catch(function () {}); });
}
function getPhoto(id) { return S.photos[id] ? Promise.resolve(S.photos[id]) : call('photoData', id).then(function (u) { return S.photos[id] = u; }); }

/* ---------- 적는 창 ---------- */
var KEY = { Weights: 'weights', Meals: 'meals', Workouts: 'workouts', Strength: 'strength', Foods: 'foods' };
function open_(t, id, o) {
  var r = id && S[KEY[t]].filter(function (x) { return x.id === id; })[0];
  F = { t: t, back: t === 'Foods' && F && F.t === 'Meals' ? F : null, edit: !!r, busy: false, del: false, err: '', v: Object.assign(r ? {} : { id: uid(), date: S.day }, r || {}, o) };
  if (t === 'Workouts' && !F.v.type) F.v.type = 'run'; if (t === 'Workouts' && !F.v.barKind) F.v.barKind = 'pullup'; if (t === 'Strength' && !F.v.kind) F.v.kind = 'pullmax';
  if (t === 'Ask') F.v = { q: '순서', extra: '', photo: true };
  if (t === 'Meals' && F.v.photoId) getPhoto(F.v.photoId).then(form).catch(function () {});
  form(); $('sheet').classList.add('open'); $('panel').scrollTop = 0;
}
function close_() { if (F && F.busy) return; if (F && F.back) { F = F.back; return form(); } F = null; $('sheet').classList.remove('open'); draw(); }
function seg(k, list) { return '<div class="seg">' + list.map(function (x) { return '<button data-a="set" data-k="' + k + '" data-n="' + x[0] + '" aria-pressed="' + (F.v[k] === x[0]) + '" class="' + (F.v[k] === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>'; }
function inp(k, label, mode, ph) { return '<label>' + label + '<input class="fld" data-k="' + k + '" inputmode="' + (mode || 'decimal') + '" autocomplete="off" placeholder="' + (ph || '') + '" value="' + esc(F.v[k]) + '"></label>'; }
function form() {
  if (!F) return; var v = F.v, h = '', title = { Weights: '몸무게', Meals: '끼니', Workouts: '운동', Strength: '힘 기록', Foods: '내 음식', Ask: '식단 상담' }[F.t];
  if (F.t === 'Weights') h = inp('kg', '몸무게 (kg)', 'decimal', '예: 57.4');
  if (F.t === 'Meals') { var u = v.photo ? 'data:image/jpeg;base64,' + v.photo : v.removePhoto ? '' : S.photos[v.photoId];
    h = seg('slot', SLOT.map(function (s) { return [s, s]; })) + '<button class="photo" data-a="photo">' + (u ? '<img alt="고른 사진" src="' + u + '">' : v.photoId && !v.removePhoto ? '사진 불러오는 중…' : '+ 사진 찍기 · 고르기') + '</button>' + (u ? '<button class="b w" data-a="nophoto" style="margin-top:8px">사진 빼기</button>' : '') + inp('text', '먹은 것과 양', 'text', '예: 닭가슴살 150g, 밥 반 공기') + '<div class="est" id="est">' + est() + '</div>'; }
  if (F.t === 'Workouts') { h = seg('type', [['run', '러닝'], ['climb', '클라이밍'], ['bar', '철봉']]);
    if (v.type === 'run') h += inp('km', '거리 (km)') + inp('minutes', '시간 (분, 안 적어도 돼요)', 'numeric');
    if (v.type === 'climb') h += inp('minutes', '시간 (분, 안 적어도 돼요)', 'numeric') + '<label>몸 느낌</label>' + seg('feel', [['light', '가벼움'], ['normal', '보통'], ['heavy', '무거움']]);
    if (v.type === 'bar') h += seg('barKind', [['pullup', '풀업'], ['ilv', 'ILV']]) + '<div class="two"><div>' + inp('amount', v.barKind === 'ilv' ? '한 세트 초' : '한 세트 개수', 'numeric') + '</div><div>' + inp('sets', '세트', 'numeric') + '</div></div>'; }
  if (F.t === 'Strength') h = seg('kind', [['pullmax', '풀업 최대'], ['inbody', '인바디']]) + (v.kind === 'pullmax' ? inp('reps', '한 번에 최대 몇 개', 'numeric') : inp('muscle', '골격근량 (kg)') + inp('fatPct', '체지방률 (%, 안 적어도 돼요)'));
  if (F.t === 'Foods') h = inp('name', '음식 이름', 'text', '예: 그릭요거트') + '<p class="t15" style="margin:12px 0 0">한 번 먹는 양(1개·1봉·1컵)에 든 값을 포장지에서 옮겨 주세요.</p><div class="two"><div>' + inp('p', '단백질 (g)') + '</div><div>' + inp('c', '탄수화물 (g)') + '</div><div>' + inp('f', '지방 (g)') + '</div><div>' + inp('g', '그 양의 무게 (g, 선택)') + '</div></div>';
  if (F.t === 'Ask') h = seg('q', [['순서', '먹는 순서'], ['양', '양'], ['한주', '지난 7일']]) + '<label>더 물어볼 것<textarea class="fld" rows="2" data-k="extra" placeholder="예: 오늘 저녁 클라이밍 가기 전이야">' + esc(v.extra) + '</textarea></label>' + (askPhotos().length ? '<button class="ck ' + (v.photo ? 'on' : '') + '" data-a="mark" data-k="photo"><i>' + (v.photo ? '✓' : '') + '</i>이날 끼니 사진도 같이</button>' : '') + '<p class="t15">최근 7일 기록과 질문을 묶어 드려요. 공유 창에서 Claude를 고르면 되고, 고르기 전에는 어디에도 보내지 않아요.</p>';
  else if (F.t !== 'Foods') h += '<label>날짜<input class="fld" type="date" data-k="date" max="' + today() + '" value="' + esc(v.date) + '"></label>';
  h = '<div class="row"><h2>' + title + (F.t === 'Ask' ? '' : F.edit ? ' 고치기' : ' 적기') + '</h2><button class="b w" data-a="close">닫기</button></div>' + h + '<div class="err" role="alert">' + esc(F.err) + '</div>';
  h += F.t === 'Ask' ? '<button class="b full" data-a="share">Claude로 보내기</button><button class="b w full" data-a="copy">글만 복사하기</button>' : '<button class="b full keep" data-a="save"' + (F.busy ? ' disabled' : '') + '>' + (F.busy ? '저장하는 중…' : F.err ? '다시 저장' : '저장') + '</button>' + (F.edit ? '<button class="b w full" data-a="del"' + (F.busy ? ' disabled' : '') + '>' + (F.del ? '한 번 더 누르면 지워져요' : '지우기') + '</button>' : '');
  $('panel').innerHTML = h;
}
function save() {
  var f = F, v = Object.assign({}, f.v), k = KEY[f.t]; if (f.busy) return;
  ['kg', 'km', 'minutes', 'amount', 'sets', 'reps', 'muscle', 'fatPct', 'g', 'p', 'c', 'f'].forEach(function (x) { if (v[x] != null) v[x] = String(v[x]).trim().replace(',', '.'); });
  if (v.date > today()) { f.err = '앞날은 적을 수 없어요'; return form(); }
  if (f.t === 'Meals' && !v.slot) { f.err = '끼니를 골라 주세요'; return form(); }
  f.busy = true; f.err = ''; form();
  call('saveRow', f.t, v).then(function (r) {
    S[k] = S[k].filter(function (x) { return x.id !== r.id && x.id !== v.id && !(k === 'weights' && x.date === r.date); }).concat(r).sort(byDate); if (k === 'foods') Plan.setMine(S.foods);
    if (v.photo && r.photoId) S.photos[r.photoId] = 'data:image/jpeg;base64,' + v.photo;
    f.busy = false; S.menu = 0; close_(); toast('저장했어요');
    if (k === 'meals' && $('next')) $('next').scrollIntoView({ block: 'start' });
  }).catch(function (e) { f.busy = false; f.err = '저장하지 못했어요. ' + e.message; form(); });
}
function del() {
  var f = F, k = KEY[f.t]; if (f.busy) return; if (!f.del) { f.del = true; return form(); }
  f.busy = true; form();
  call('deleteRow', f.t, f.v.id).then(function () { S[k] = S[k].filter(function (x) { return x.id !== f.v.id; }); if (k === 'foods') Plan.setMine(S.foods); f.busy = false; close_(); toast('지웠어요'); })
    .catch(function (e) { f.busy = f.del = false; f.err = '지우지 못했어요. ' + e.message; form(); });
}

/* ---------- 식단 상담: 기록을 글로 묶어 공유 창에 넘긴다 ---------- */
function askPhotos() { return S.meals.filter(function (m) { return m.date === S.day && m.photoId && S.photos[m.photoId]; }).slice(0, 4); }
function askText() {
  var d = S.day, from = Calc.addDays(d, -6), a = Calc.avg7(S.weights, d), last = Calc.between(S.weights, from, d).pop(), kg = a || (last && +last.kg);
  var q = { 순서: '이날 끼니를 어떤 순서로 먹으면 좋을지 음식 이름을 들어 알려줘.', 양: '이날 끼니의 양이 맞는지, 무엇을 얼마나 더하거나 줄이면 좋을지 g이나 손바닥·개수로 알려줘.', 한주: '지난 7일을 보고 잘 지켜진 것과 다음 주에 하나만 바꿀 것을 알려줘.' }[F.v.q];
  var out = ['내 식단을 상담해 줘. 답은 한국어로 짧게.', '', '질문: ' + q]; if (F.v.extra.trim()) out.push('더 물어볼 것: ' + F.v.extra.trim());
  out.push('', '내 기준', PROFILE);
  if (kg) out.push('- 지금: ' + f1(kg) + 'kg' + (a ? ' (7일 평균)' : ''), '- 단백질 참고 범위: 하루 ' + Math.round(kg * 1.2) + '~' + Math.round(kg * 2) + 'g (몸무게 1kg당 1.2~2.0g, 캐나다영양사협회·ACSM 2016)');
  out.push('', '최근 7일 기록 (' + from + ' ~ ' + d + ')');
  for (var i = 0; i < 7; i++) { var x = Calc.addDays(from, i), l = []; [['Weights', 'weights'], ['Meals', 'meals'], ['Workouts', 'workouts']].forEach(function (t) { S[t[1]].forEach(function (r) { if (r.date === x) { var e = desc(t[0], r), m = t[0] === 'Meals' && r.text ? '어림 ' + marks(r) : ''; l.push(e[0] + ' ' + e[1] + (m && m !== '어림 ' ? ' (' + m + ')' : '')); } }); }); out.push('- ' + kday(x) + ': ' + (l.join(' / ') || '기록 없음')); }
  out.push('', '지켜 줄 것: 사진이나 글로 알 수 없는 양은 짐작이라고 밝혀 줘. 빠진 기록을 안 먹은 것으로 보지 마. 끼니를 거르거나 급하게 빼는 방법은 권하지 말고, 양이 너무 적어 보이면 먼저 말해 줘. 근거가 엇갈리는 내용은 그렇다고 말해 줘.');
  return out.join('\n');
}
function copy() { return navigator.clipboard.writeText(askText()).then(function () { toast('복사했어요. Claude에 붙여 넣어 주세요'); }).catch(function () { F.err = '복사하지 못했어요'; form(); }); }
function share() {
  var o = { text: askText() }, fs = F.v.photo ? askPhotos().map(function (m, i) { var b = atob(S.photos[m.photoId].split(',')[1]), u = new Uint8Array(b.length); for (var j = 0; j < b.length; j++) u[j] = b.charCodeAt(j); return new File([u], 'meal-' + (i + 1) + '.jpg', { type: 'image/jpeg' }); }) : [];
  if (!navigator.share) return copy();
  if (fs.length && navigator.canShare && navigator.canShare({ text: o.text, files: fs })) o.files = fs;
  navigator.share(o).catch(function (e) { if (e.name !== 'AbortError') copy(); });
}

/* ---------- 누르기 ---------- */
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-a]'); if (!b) return; var x = b.dataset, a = x.a;
  if (a === 'tab') { S.tab = x.n; draw(); scrollTo(0, 0); }
  if (a === 'day') { S.day = Calc.addDays(S.day, +x.n); if (S.day > today()) S.day = today(); draw(); }
  if (a === 'range') { S.range = +x.n; draw(); }
  if (a === 'more') { S.more += 60; draw(); }
  if (a === 'reload') { S.state = 'load'; draw(); load(); }
  if (a === 'key') { var k = $('key').value.trim(), m = /t=([^&]+)/.exec(k); TOKEN = m ? decodeURIComponent(m[1]) : k; localStorage.setItem('mw_token', TOKEN); S.state = 'load'; draw(); load(); }
  if (a === 'open') open_(x.t, x.id, x.slot ? { slot: x.slot } : x.type ? { type: x.type } : x.name ? { name: x.name } : {});
  if (a === 'menu') { S.menu++; draw(); }
  if (a === 'active') { if (S.workouts.some(function (w) { return w.date === S.day && w.type !== 'bar'; })) toast('오늘 운동 기록이 있어서 운동하는 날로 계산해요'); else { if (active()) localStorage.removeItem('mw_active'); else localStorage.setItem('mw_active', S.day); draw(); } }
  if (a === 'close') close_();
  if (!F || F.busy) return;
  if (a === 'set') { F.v[x.k] = x.n; form(); }
  if (a === 'mark') { F.v[x.k] = F.v[x.k] ? '' : '1'; form(); }
  if (a === 'photo') { $('file').value = ''; $('file').click(); }
  if (a === 'nophoto') { delete F.v.photo; F.v.removePhoto = true; form(); }
  if (a === 'save') save(); if (a === 'del') del(); if (a === 'share') share(); if (a === 'copy') copy();
});
document.addEventListener('input', function (e) { if (F && e.target.dataset.k) F.v[e.target.dataset.k] = e.target.value; if (F && F.t === 'Meals' && (e.target.dataset.k === 'text' || e.target.dataset.k === 'date')) $('est').innerHTML = est(); });
document.addEventListener('pointerdown', tip); document.addEventListener('pointermove', tip);
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && F) close_(); });
$('file').addEventListener('change', function () {
  var file = this.files[0], f = F; if (!file || !f) return; var img = new Image(), u = URL.createObjectURL(file);
  img.onload = function () { var s = Math.min(1, 1200 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); f.v.photo = c.toDataURL('image/jpeg', .8).split(',')[1]; delete f.v.removePhoto; URL.revokeObjectURL(u); if (F === f) form(); };
  img.onerror = function () { URL.revokeObjectURL(u); f.err = '이 사진은 열 수 없어요'; if (F === f) form(); }; img.src = u;
});
/* 다시 열었을 때 새로 읽고, 자정이 지났으면 오늘로 옮긴다 */
var seen = today();
document.addEventListener('visibilitychange', function () { if (document.hidden || F) return; if (seen !== today()) { if (S.day === seen) S.day = today(); seen = today(); draw(); } if (S.state === 'ok') load(); });
draw(); load();
if ('serviceWorker' in navigator && location.hostname !== '127.0.0.1') navigator.serviceWorker.register('sw.js');
