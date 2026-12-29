/* The motorway at the top of the page. You drive the lead car; the controller drives the rest. */
(function () {
  "use strict";
  var N = window.NeuroCruise, $ = function (id) { return document.getElementById(id); };
  var road = $("road"), trace = $("trace"), slider = $("speed"), out = $("speedOut"), play = $("play");
  if (!N || !road.getContext) return;
  var MPH = 2.23694, LEAD_BRAKE = 4, LEAD_ACCEL = 2, KEEP = 450;
  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var lead, target, cars, x, log, ctl = N.nmpc, running = !still, visible = true, pulse = 0, t = 0;

  function reset() {
    lead = target = 25; x = 0; t = 0; log = []; cars = [];
    var n = road.clientWidth < 700 ? 2 : 4;
    for (var i = 0; i < n; i++) cars.push(new N.Car(25));
  }
  function step() {
    var goal = target;
    if (pulse > 0) { pulse--; goal = Math.min(target, 7); }
    lead += Math.max(-LEAD_BRAKE * 0.1, Math.min(LEAD_ACCEL * 0.1, goal - lead));
    x += lead * 0.1; t++;
    var ahead = lead;
    cars.forEach(function (c) { var v = c.v; c.step(ahead, ctl); ahead = v; });
    log.push([lead].concat(cars.map(function (c) { return c.v; })));
    if (log.length > KEEP) log.shift();
  }
  function fit(c) {
    var r = window.devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight;
    if (c.width !== Math.round(w * r)) { c.width = Math.round(w * r); c.height = Math.round(h * r); }
    var g = c.getContext("2d"); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h);
    return { g: g, w: w, h: h };
  }
  function car(g, front, y, len, colour) {
    var h = Math.max(17, len * 0.5); g.fillStyle = colour; g.beginPath(); g.roundRect(front - len, y - h / 2, len, h, 5); g.fill();
    g.fillStyle = "#00335d"; g.fillRect(front - len * 0.42, y - h / 2 + 3, len * 0.16, h - 6);
    g.fillRect(front - len * 0.86, y - h / 2 + 3, len * 0.1, h - 6);
  }
  function draw(part) {
    var c = fit(road), g = c.g, y = c.h * 0.62, n = cars.length, i;
    var small = c.w < 700, len = small ? Math.max(32, c.w * 0.09) : 0;      // phones: draw the cars larger than scale
    var px = small ? (c.w - len * (n + 1) - 24) / (n * 60) : c.w / (n * 60 + 28);
    var off = ((x + lead * part * 0.1) * px) % (9 * px);
    g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, y + 32); g.lineTo(c.w, y + 32); g.stroke();
    g.setLineDash([3 * px, 6 * px]); g.lineDashOffset = off;
    g.beginPath(); g.moveTo(0, y - 30); g.lineTo(c.w, y - 30); g.stroke(); g.setLineDash([]);
    if (!small) len = Math.max(4.5 * px, 20);
    var front = c.w - (small ? 12 : 14 * px);
    car(g, front, y, len, "#ffcb05");
    g.font = "600 15px Overpass, Arial"; g.textAlign = "center";
    var rear = front - len;
    for (i = 0; i < cars.length; i++) {
      front = rear - cars[i].d * px;
      if (rear - front > 46) { g.fillStyle = "#fff"; g.fillText(Math.round(cars[i].d) + " m", (rear + front) / 2, y + 5); }
      car(g, front, y, len, "#fff"); rear = front - len;
    }
    c = fit(trace); g = c.g;
    var L = 30, R = 78, T = 10, B = 10, sy = function (v) { return c.h - B - v * MPH / 70 * (c.h - T - B); };
    g.font = "500 14px Overpass, Arial"; g.textAlign = "right"; g.lineWidth = 1;
    [0, 30, 60].forEach(function (m) {
      var yy = sy(m / MPH); g.strokeStyle = "rgba(255,255,255,.28)"; g.beginPath(); g.moveTo(L, yy); g.lineTo(c.w - R, yy); g.stroke();
      g.fillStyle = "#fff"; g.fillText(m, L - 8, yy + 5);
    });
    if (!log.length) return;
    var dx = (c.w - L - R) / KEEP, last = log.length - 1;
    for (i = cars.length; i >= 0; i--) {
      g.strokeStyle = i ? "rgba(255,255,255," + (1 - 0.18 * (i - 1)) + ")" : "#ffcb05"; g.lineWidth = i ? 2 : 3;
      g.beginPath(); log.forEach(function (r, k) { g.lineTo(L + k * dx, sy(r[i])); }); g.stroke();
    }
    g.textAlign = "left"; var ya = sy(log[last][0]) + 5, yb = sy(log[last][cars.length]) + 5, xx = L + last * dx + 8;
    if (Math.abs(ya - yb) < 18) { var mid = (ya + yb) / 2, up = ya <= yb ? -9 : 9; ya = mid + up; yb = mid - up; }
    g.fillStyle = "#ffcb05"; g.fillText("Lead car", xx, ya); g.fillStyle = "#fff"; g.fillText("Last car", xx, yb);
  }

  var before = 0, acc = 0;
  function frame(now) {
    if (running && visible) {
      acc += Math.min((now - before) / 1000, 0.25);
      while (acc >= 0.1) { step(); acc -= 0.1; }
      draw(acc * 10);
    }
    before = now; requestAnimationFrame(frame);
  }
  function setPlay(on) { running = on; play.textContent = on ? "Pause" : "Play"; }
  function show() { out.textContent = slider.value + " mph"; }

  $("brake").onclick = function () { pulse = 60; setPlay(true); };
  play.onclick = function () { setPlay(!running); };
  slider.oninput = function () { target = slider.value / MPH; pulse = 0; show(); setPlay(true); };
  document.querySelectorAll("input[name=ctl]").forEach(function (r) {
    r.onchange = function () { ctl = N[r.value]; cars.forEach(function (c) { c.mem = {}; }); setPlay(true); };
  });
  new IntersectionObserver(function (e) { visible = e[e.length - 1].isIntersecting; }).observe($("demo"));
  var wide = innerWidth;
  addEventListener("resize", function () {
    if (innerWidth !== wide) { var was = wide < 700; wide = innerWidth; if (was !== wide < 700) { reset(); slider.value = 56; show(); } }
    draw(0);
  });
  reset(); slider.value = 56; show(); setPlay(running);
  for (var i = 0; i < 200; i++) step();          // a little history, so the chart is not empty
  pulse = 60; if (still) for (i = 0; i < 170; i++) step();
  draw(0); if (document.fonts) document.fonts.ready.then(function () { draw(0); });
  requestAnimationFrame(frame);
})();
