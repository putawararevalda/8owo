"""Digit-order arithmetic solver.

Given a string of digits (order fixed, no rearranging), find ways to
group adjacent digits into numbers and join the numbers with
+ - * / so the resulting expression evaluates to a target value.
"""
from fractions import Fraction
from itertools import product


def _groupings(digits: str):
    """Yield every way to split `digits` into contiguous number-groups."""
    n = len(digits)
    if n == 0:
        return
    # each of the n-1 internal gaps either has a split or not -> 2**(n-1) options
    for mask in range(1 << (n - 1)):
        groups = []
        start = 0
        for i in range(n - 1):
            if mask & (1 << i):
                groups.append(digits[start:i + 1])
                start = i + 1
        groups.append(digits[start:])
        # reject groups with a leading zero unless the group is exactly "0"
        if all(g == "0" or not g.startswith("0") for g in groups):
            yield groups


def _evaluate(nums, ops):
    """Evaluate nums[0] ops[0] nums[1] ops[1] ... with standard precedence."""
    vals = [nums[0]]
    pending_ops = []
    for op, n in zip(ops, nums[1:]):
        if op == "*":
            vals[-1] = vals[-1] * n
        elif op == "/":
            if n == 0:
                return None
            vals[-1] = vals[-1] / n
        else:
            pending_ops.append(op)
            vals.append(n)

    result = vals[0]
    for op, v in zip(pending_ops, vals[1:]):
        result = result + v if op == "+" else result - v
    return result


def _expr_string(groups, ops):
    """Render groups/ops as a string, wrapping each */÷ chain in
    parentheses so the evaluation order is unambiguous (e.g. avoids
    "87 / 2 * 0" reading like a divide-by-zero when it's really
    (87 / 2) * 0).
    """
    terms = []
    sign = "+"
    nums = [groups[0]]
    term_ops = []
    for op, g in zip(ops, groups[1:]):
        if op in ("+", "-"):
            terms.append((sign, nums, term_ops))
            sign, nums, term_ops = op, [g], []
        else:
            term_ops.append(op)
            nums.append(g)
    terms.append((sign, nums, term_ops))

    parts = []
    for i, (sign, nums, term_ops) in enumerate(terms):
        term_str = nums[0]
        for op, n in zip(term_ops, nums[1:]):
            term_str += f" {op} {n}"
        if len(nums) > 1:
            term_str = f"({term_str})"
        parts.append(term_str if i == 0 else f" {sign} {term_str}")
    return "".join(parts)


def solve(digits: str, target: int, max_results: int = 25, max_digits: int = 12):
    """Return up to `max_results` expression strings using `digits` in
    order (digits only, no rearranging) that evaluate to `target`.
    """
    digits = "".join(ch for ch in digits if ch.isdigit())
    if not digits:
        raise ValueError("input harus mengandung setidaknya satu digit")
    if len(digits) > max_digits:
        raise ValueError(f"input terlalu panjang (maksimal {max_digits} digit)")

    target_frac = Fraction(target)
    seen = set()
    results = []

    for groups in _groupings(digits):
        nums = [Fraction(int(g)) for g in groups]
        if len(nums) == 1:
            if nums[0] == target_frac:
                expr = groups[0]
                if expr not in seen:
                    seen.add(expr)
                    results.append(expr)
            continue

        for ops in product("+-*/", repeat=len(nums) - 1):
            value = _evaluate(nums, ops)
            if value is not None and value == target_frac:
                expr = _expr_string(groups, ops)
                if expr not in seen:
                    seen.add(expr)
                    results.append(expr)
                    if len(results) >= max_results:
                        return results
    return results
