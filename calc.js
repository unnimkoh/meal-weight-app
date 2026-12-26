/* 날짜는 모두 'YYYY-MM-DD' 글자. 화면과 검사(test)가 같이 쓴다 */
var Calc = (function () {
  function ms(d) { return Date.parse(d + 'T00:00:00Z'); }
  function addDays(d, n) { return new Date(ms(d) + n * 864e5).toISOString().slice(0, 10); }
  function diff(a, b) { return Math.round((ms(b) - ms(a)) / 864e5); }
  function weekStart(d) { return addDays(d, -((new Date(ms(d)).getUTCDay() + 6) % 7)); }
  function between(rows, a, b) { return rows.filter(function (r) { return r.date >= a && r.date <= b; }); }
  function mean(a) { return a.reduce(function (x, y) { return x + y; }, 0) / a.length; }
  /* 그날 포함 7일. 적은 날이 3일 미만이면 null */
  function avg7(weights, d) {
    var v = between(weights, addDays(d, -6), d).map(function (w) { return Number(w.kg); });
    return v.length < 3 ? null : mean(v);
  }
  /* 월~일, 같은 날 여러 번은 1회 */
  function weekCount(workouts, type, d) {
    var s = weekStart(d), days = {};
    between(workouts, s, addDays(s, 6)).forEach(function (w) { if (w.type === type) days[w.date] = 1; });
    return Object.keys(days).length;
  }
  function feelGroups(workouts, weights) {
    var by = {}, out = {};
    weights.forEach(function (w) { by[w.date] = Number(w.kg); });
    workouts.forEach(function (w) { if (w.type === 'climb' && w.feel && by[w.date]) (out[w.feel] = out[w.feel] || []).push(by[w.date]); });
    return ['light', 'normal', 'heavy'].filter(function (k) { return out[k] && out[k].length >= 3; })
      .map(function (k) { return { feel: k, n: out[k].length, kg: mean(out[k]) }; });
  }
  return { addDays: addDays, diff: diff, weekStart: weekStart, between: between, mean: mean, avg7: avg7, weekCount: weekCount, feelGroups: feelGroups };
})();
if (typeof module !== 'undefined') module.exports = Calc;
