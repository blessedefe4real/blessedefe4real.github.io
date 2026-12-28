/* NeuroCruise in the browser.
   nmpc():  line-for-line port of embedded/neurocruise_nmpc.c (20-128-128-1 network).
   pid():   port of neurocruise/controllers/pid.py.
   Car:     exact zero-order-hold vehicle model from neurocruise/vehicle.py (0.1 s step, 0.5 s actuator lag). */
(function (root) {
  "use strict";
  var P = { ts: 0.1, vSet: 30, tGap: 2, dMin: 5, uMin: -3, uMax: 2, jerk: 5, range: 150, kDrag: 0.022 };
  var HIST = 30, IN = 20, H = 128;

  function decode(b64) {
    var s = atob(b64), n = s.length, u = new Uint8Array(n);
    for (var i = 0; i < n; i++) u[i] = s.charCodeAt(i);
    var f = new Float32Array(u.buffer), at = 0;
    function take(k) { var a = f.subarray(at, at + k); at += k; return a; }
    return { W0: take(H * IN), B0: take(H), W1: take(H * H), B1: take(H), W2: take(H), B2: take(1) };
  }
  var clamp = function (x, a, b) { return Math.min(Math.max(x, a), b); };
  var net = null, x = new Float64Array(IN), h0 = new Float64Array(H), h1 = new Float64Array(H);

  function limit(u, uPrev) {
    var du = P.jerk * P.ts;
    return clamp(clamp(u, uPrev - du, uPrev + du), P.uMin, P.uMax);
  }

  function nmpc(d, v, a, uPrev, h) {
    net = net || decode(root.NC_WEIGHTS);
    var vl = h[HIST - 1], al = (h[HIST - 1] - h[HIST - 6]) / (5 * P.ts);
    var f = d < P.range ? 1 : 0, dc = Math.min(d, P.range);
    var err = (dc - (P.dMin + P.tGap * v)) * f, i, j, s;
    x[0] = dc / 100; x[1] = v / 30; x[2] = a / 3; x[3] = uPrev / 3;
    x[4] = vl / 30 * f; x[5] = (vl - v) / 10 * f; x[6] = al / 3 * f;
    x[7] = clamp(err / 30, -3, 3); x[8] = Math.min(dc / Math.max(v, 1), 6) / 3; x[9] = f;
    for (j = 0; j < 10; j++) x[10 + j] = (h[HIST - 1 - 3 * (9 - j)] - vl) / 5 * f;
    for (i = 0; i < H; i++) { s = net.B0[i]; for (j = 0; j < IN; j++) s += net.W0[i * IN + j] * x[j]; h0[i] = Math.tanh(s); }
    for (i = 0; i < H; i++) { s = net.B1[i]; for (j = 0; j < H; j++) s += net.W1[i * H + j] * h0[j]; h1[i] = Math.tanh(s); }
    s = net.B2[0]; for (j = 0; j < H; j++) s += net.W2[j] * h1[j];
    var act = Math.tanh(s);
    return limit(act >= 0 ? P.uMax * act : -P.uMin * act, uPrev);
  }

  function pid(d, v, a, uPrev, h, mem) {
    var ff = P.kDrag * v, ev = P.vSet - v;
    mem.i = clamp((mem.i || 0) + ev * P.ts, -20, 20);
    var u = 0.5 * ev + 0.02 * mem.i + ff;
    if (d < P.range) u = Math.min(u, 0.23 * (d - (P.dMin + P.tGap * v)) + 0.74 * (h[HIST - 1] - v) + ff);
    return limit(u, uPrev);
  }

  function Car(v) {
    this.d = P.dMin + P.tGap * v; this.v = v; this.a = 0; this.u = 0; this.mem = {}; this.h = [];
    for (var i = 0; i < HIST; i++) this.h.push(v);
  }
  Car.prototype.step = function (vLead, ctl) {
    this.h.push(vLead); this.h.shift();
    var u = this.u = ctl(this.d, this.v, this.a, this.u, this.h, this.mem), d = this.d, v = this.v, a = this.a;
    this.d = d - 0.09989008062231952 * v - 0.004679199778215593 * a - 0.000317135570897399 * u + 0.1 * vLead;
    this.v = 0.997802418226309 * v + 0.09053168106588831 * a + 0.009358399556431184 * u;
    this.a = 0.8187307530779818 * a + 0.18126924692201818 * u;
    if (this.v < 0) { this.v = 0; this.a = Math.max(this.a, 0); }
  };

  root.NeuroCruise = { P: P, nmpc: nmpc, pid: pid, Car: Car };
})(typeof window !== "undefined" ? window : globalThis);
