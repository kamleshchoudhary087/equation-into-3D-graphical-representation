import numpy as np
import pytest

from math_parser import parse_math_expression
from numerical_integration import (
    exact_integral,
    revolution_surface,
    simpson_one_third,
    simpson_three_eighth,
    trapezoidal,
)


def test_trapezoidal_sine_integral():
    value, _, _, _, _ = trapezoidal("sin(x)", 0, np.pi, 100)
    assert abs(value - 2) < 2e-3


def test_simpson_one_third_polynomial_is_exact():
    value, _, _, _, _ = simpson_one_third("x^2", 0, 2, 10)
    assert abs(value - 8 / 3) < 1e-12


def test_simpson_three_eighth_polynomial_is_exact():
    value, _, _, _, _ = simpson_three_eighth("x^2", 0, 3, 3)
    assert abs(value - 9) < 1e-12


def test_exact_integral_returns_finite_definite_value():
    assert np.isclose(exact_integral("sin(x)", 0, np.pi), 2)


def test_integral_respects_reversed_limits():
    value, _, _, _, _ = trapezoidal("x", 2, 0, 10)
    assert np.isclose(value, -2)


@pytest.mark.parametrize(
    "expression",
    [
        '__import__("os").system("echo unsafe")',
        "x.real",
        "x[0]",
    ],
)
def test_expression_parser_rejects_non_math_input(expression):
    with pytest.raises(ValueError):
        parse_math_expression(expression)


def test_caret_expression_has_mathematical_power_precedence():
    expression = parse_math_expression("sqrt(25-x^2)")
    assert expression.subs("x", 3) == 4


@pytest.mark.parametrize(
    "expression, value, expected",
    [
        ("sinh(x)", 2, np.sinh(2)),
        ("asinh(x)", 1, np.arcsinh(1)),
        ("log(x, 2)", 8, 3),
        ("log10(x)", 100, 2),
        ("log2(x)", 8, 3),
        ("floor(x)", 2.8, 2),
        ("ceil(x)", 2.2, 3),
    ],
)
def test_extended_math_functions_evaluate(expression, value, expected):
    parsed = parse_math_expression(expression)
    assert np.isclose(float(parsed.subs("x", value)), expected)


def test_only_log_accepts_a_base_argument():
    with pytest.raises(ValueError, match="one argument"):
        parse_math_expression("sin(x, 2)")


def test_simpson_rules_validate_subinterval_count():
    with pytest.raises(ValueError, match="even number"):
        simpson_one_third("x", 0, 1, 3)
    with pytest.raises(ValueError, match="divisible by 3"):
        simpson_three_eighth("x", 0, 1, 4)


def test_nonfinite_samples_and_limits_are_rejected():
    with pytest.raises(ValueError, match="finite"):
        trapezoidal("1/x", 0, 1, 10)
    with pytest.raises(ValueError, match="distinct"):
        exact_integral("x", 1, 1)


def test_divergent_exact_integral_is_reported():
    with pytest.raises(ValueError, match="non-finite"):
        exact_integral("1/x", -1, 1)


def test_revolution_surface_uses_function_as_radius():
    surface_x, surface_y, surface_z, profile_x, radii = revolution_surface(
        "2", 0, 5, profile_points=20, angular_points=16
    )
    assert surface_x.shape == (16, 20)
    assert np.allclose(radii, 2)
    assert np.allclose(np.hypot(surface_y, surface_z), 2)
    assert np.isclose(profile_x[0], 0) and np.isclose(profile_x[-1], 5)


def test_sphere_profile_generates_spherical_radii():
    _, surface_y, surface_z, profile_x, radii = revolution_surface(
        "sqrt(4-x^2)", -2, 2, profile_points=5, angular_points=12
    )
    assert np.allclose(radii, np.sqrt(4 - profile_x**2))
    assert np.allclose(np.hypot(surface_y, surface_z), radii[None, :])


def test_revolution_surface_rejects_negative_radius():
    with pytest.raises(ValueError, match="nonnegative"):
        revolution_surface("x", -1, 1)
