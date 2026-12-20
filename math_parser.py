import ast
import math
import operator

import sympy as sp


_BINARY_OPERATORS = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.Pow: operator.pow,
    ast.BitXor: operator.pow,
}
_UNARY_OPERATORS = {
    ast.UAdd: operator.pos,
    ast.USub: operator.neg,
}
_FUNCTIONS = {
    "sin": sp.sin,
    "cos": sp.cos,
    "tan": sp.tan,
    "asin": sp.asin,
    "acos": sp.acos,
    "atan": sp.atan,
    "asinh": sp.asinh,
    "acosh": sp.acosh,
    "atanh": sp.atanh,
    "sinh": sp.sinh,
    "cosh": sp.cosh,
    "tanh": sp.tanh,
    "sqrt": sp.sqrt,
    "abs": sp.Abs,
    "exp": sp.exp,
    "log": sp.log,
    "ln": sp.log,
    "log10": lambda value: sp.log(value, 10),
    "log2": lambda value: sp.log(value, 2),
    "floor": sp.floor,
    "ceil": sp.ceiling,
}


def parse_math_expression(expression, symbols=("x",)):
    """Parse arithmetic and whitelisted math functions without evaluating Python."""
    if not isinstance(expression, str):
        raise ValueError("Equation must be text")
    source = expression.strip()
    if not source:
        raise ValueError("Equation cannot be empty")
    if len(source) > 256:
        raise ValueError("Equation is too long (maximum 256 characters)")

    if "=" in source:
        parts = source.split("=")
        valid_left_side = len(parts) == 2 and (
            parts[0].strip() == "y" and "x" in symbols
        )
        if not valid_left_side:
            raise ValueError("Use a single-variable equation such as y = sqrt(25-x^2)")
        source = parts[1].strip()

    try:
        tree = ast.parse(source.replace("^", "**"), mode="eval")
    except SyntaxError as exc:
        raise ValueError("Enter a valid mathematical expression") from exc
    if sum(1 for _ in ast.walk(tree)) > 128:
        raise ValueError("Equation is too complex")

    symbol_map = {name: sp.Symbol(name) for name in symbols}
    constants = {"pi": sp.pi, "e": sp.E}

    def convert(node):
        if isinstance(node, ast.Expression):
            return convert(node.body)
        if isinstance(node, ast.Constant) and type(node.value) in (int, float):
            if not math.isfinite(node.value):
                raise ValueError("Numeric values must be finite")
            return sp.Integer(node.value) if isinstance(node.value, int) else sp.Float(node.value)
        if isinstance(node, ast.Name):
            if node.id in symbol_map:
                return symbol_map[node.id]
            if node.id in constants:
                return constants[node.id]
            raise ValueError("Unsupported symbol: {}".format(node.id))
        if isinstance(node, ast.BinOp):
            operation = _BINARY_OPERATORS.get(type(node.op))
            if operation is None:
                raise ValueError("Unsupported operator")
            left = convert(node.left)
            right = convert(node.right)
            if isinstance(node.op, (ast.Pow, ast.BitXor)) and right.is_number:
                if abs(float(right)) > 1000:
                    raise ValueError("Numeric exponents must have magnitude at most 1000")
            return operation(left, right)
        if isinstance(node, ast.UnaryOp):
            operation = _UNARY_OPERATORS.get(type(node.op))
            if operation is None:
                raise ValueError("Unsupported unary operator")
            return operation(convert(node.operand))
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Name):
            function = _FUNCTIONS.get(node.func.id)
            if function is None:
                raise ValueError("Unsupported function: {}".format(node.func.id))
            valid_arity = (
                1 <= len(node.args) <= 2
                if node.func.id == "log"
                else len(node.args) == 1
            )
            if node.keywords or not valid_arity:
                raise ValueError("Math functions accept one argument (log also accepts a base)")
            return function(*(convert(argument) for argument in node.args))
        raise ValueError("Unsupported expression syntax")

    return convert(tree)
