// JS port of backend/engine.py's digit-order arithmetic solver, adapted to
// run as a Cloudflare Pages Function (no Python runtime available on Pages).
// Uses BigInt-based fractions to match the exact rational arithmetic that
// Python's Fraction gave the original implementation.

function gcdBig(a, b) {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b) {
    [a, b] = [b, a % b];
  }
  return a;
}

class Frac {
  constructor(num, den = 1n) {
    if (den < 0n) {
      num = -num;
      den = -den;
    }
    const g = gcdBig(num, den) || 1n;
    this.num = num / g;
    this.den = den / g;
  }

  static fromInt(n) {
    return new Frac(BigInt(n));
  }

  add(o) {
    return new Frac(this.num * o.den + o.num * this.den, this.den * o.den);
  }

  sub(o) {
    return new Frac(this.num * o.den - o.num * this.den, this.den * o.den);
  }

  mul(o) {
    return new Frac(this.num * o.num, this.den * o.den);
  }

  div(o) {
    return new Frac(this.num * o.den, this.den * o.num);
  }

  isZero() {
    return this.num === 0n;
  }

  equals(o) {
    return this.num === o.num && this.den === o.den;
  }
}

function* groupings(digits) {
  const n = digits.length;
  if (n === 0) return;
  const gaps = n - 1;
  const total = 1 << gaps;
  for (let mask = 0; mask < total; mask++) {
    const groups = [];
    let start = 0;
    for (let i = 0; i < gaps; i++) {
      if (mask & (1 << i)) {
        groups.push(digits.slice(start, i + 1));
        start = i + 1;
      }
    }
    groups.push(digits.slice(start));
    if (groups.every((g) => g === "0" || !g.startsWith("0"))) {
      yield groups;
    }
  }
}

function evaluate(nums, ops) {
  const vals = [nums[0]];
  const pendingOps = [];
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    const n = nums[i + 1];
    if (op === "*") {
      vals[vals.length - 1] = vals[vals.length - 1].mul(n);
    } else if (op === "/") {
      if (n.isZero()) return null;
      vals[vals.length - 1] = vals[vals.length - 1].div(n);
    } else {
      pendingOps.push(op);
      vals.push(n);
    }
  }

  let result = vals[0];
  for (let i = 0; i < pendingOps.length; i++) {
    const op = pendingOps[i];
    const v = vals[i + 1];
    result = op === "+" ? result.add(v) : result.sub(v);
  }
  return result;
}

function exprString(groups, ops) {
  const terms = [];
  let sign = "+";
  let nums = [groups[0]];
  let termOps = [];
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    const g = groups[i + 1];
    if (op === "+" || op === "-") {
      terms.push([sign, nums, termOps]);
      sign = op;
      nums = [g];
      termOps = [];
    } else {
      termOps.push(op);
      nums.push(g);
    }
  }
  terms.push([sign, nums, termOps]);

  const parts = [];
  terms.forEach(([sign, nums, termOps], i) => {
    let termStr = nums[0];
    for (let j = 0; j < termOps.length; j++) {
      termStr += ` ${termOps[j]} ${nums[j + 1]}`;
    }
    if (nums.length > 1) termStr = `(${termStr})`;
    parts.push(i === 0 ? termStr : ` ${sign} ${termStr}`);
  });
  return parts.join("");
}

const OPS = ["+", "-", "*", "/"];

function* opCombinations(len) {
  if (len === 0) {
    yield [];
    return;
  }
  const total = 4 ** len;
  for (let idx = 0; idx < total; idx++) {
    const combo = new Array(len);
    let n = idx;
    for (let i = len - 1; i >= 0; i--) {
      combo[i] = OPS[n % 4];
      n = Math.floor(n / 4);
    }
    yield combo;
  }
}

export function solve(rawDigits, target, maxResults = 25, maxDigits = 12) {
  const digits = [...rawDigits].filter((ch) => ch >= "0" && ch <= "9").join("");
  if (!digits) {
    throw new Error("input harus mengandung setidaknya satu digit");
  }
  if (digits.length > maxDigits) {
    throw new Error(`input terlalu panjang (maksimal ${maxDigits} digit)`);
  }

  const targetFrac = Frac.fromInt(target);
  const seen = new Set();
  const results = [];

  for (const groups of groupings(digits)) {
    const nums = groups.map((g) => Frac.fromInt(parseInt(g, 10)));
    if (nums.length === 1) {
      if (nums[0].equals(targetFrac)) {
        const expr = groups[0];
        if (!seen.has(expr)) {
          seen.add(expr);
          results.push(expr);
        }
      }
      continue;
    }

    for (const ops of opCombinations(nums.length - 1)) {
      const value = evaluate(nums, ops);
      if (value !== null && value.equals(targetFrac)) {
        const expr = exprString(groups, ops);
        if (!seen.has(expr)) {
          seen.add(expr);
          results.push(expr);
          if (results.length >= maxResults) return results;
        }
      }
    }
  }
  return results;
}

const TARGET = 8; // frozen per requirement, matches backend/main.py

export async function onRequestPost({ request }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ detail: "invalid JSON body" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const input = body?.input;
  if (typeof input !== "string") {
    return new Response(JSON.stringify({ detail: "field 'input' wajib berupa string" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const expressions = solve(input, TARGET);
    return new Response(
      JSON.stringify({
        input,
        target: TARGET,
        count: expressions.length,
        expressions,
      }),
      { headers: { "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(JSON.stringify({ detail: err.message }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
}
