import numpy as np
import sympy as sp

from math_parser import parse_math_expression


def _validate_interval(a, b):
    try:
        lower = float(a)
        upper = float(b)
    except (TypeError, ValueError, OverflowError) as exc:
        raise ValueError("Integration limits must be finite numbers") from exc
    if not np.isfinite(lower) or not np.isfinite(upper):
        raise ValueError("Integration limits must be finite numbers")
    if lower == upper:
        raise ValueError("Integration limits must be distinct")
    return lower, upper


def _sample(expression, a, b, n):
    a, b = _validate_interval(a, b)
    if not isinstance(n, (int, np.integer)) or n < 1:
        raise ValueError("Number of subintervals must be a positive integer")
    _, function = parse_function(expression)
    xs = np.linspace(a, b, n + 1)
    try:
        with np.errstate(divide="ignore", invalid="ignore", over="ignore"):
            values = np.asarray(function(xs), dtype=float)
    except (TypeError, ValueError, OverflowError) as exc:
        raise ValueError("Function must return real numeric values") from exc
    if values.shape == ():
        values = np.full(xs.shape, float(values))
    if values.shape != xs.shape or not np.all(np.isfinite(values)):
        raise ValueError("Function must be finite at every integration point")
    return xs, values, (b - a) / n


def parse_function(expression):
    expr = parse_math_expression(expression)
    x = sp.Symbol("x")
    f = sp.lambdify(x, expr, modules=["numpy"])
    return expr, f


def revolution_surface(expression, a, b, profile_points=80, angular_points=48):
    """Create an x-axis rotational surface using f(x) as its radius."""
    a, b = _validate_interval(a, b)
    if (
        not isinstance(profile_points, (int, np.integer))
        or not isinstance(angular_points, (int, np.integer))
        or profile_points < 2
        or angular_points < 3
    ):
        raise ValueError("Surface resolution must include at least 2 by 3 points")
    _, function = parse_function(expression)
    validation_x = np.linspace(a, b, max(profile_points, 257))
    with np.errstate(divide="ignore", invalid="ignore", over="ignore"):
        validation_radii = np.asarray(function(validation_x), dtype=float)
    if validation_radii.shape == ():
        validation_radii = np.full(validation_x.shape, float(validation_radii))
    if validation_radii.shape != validation_x.shape or not np.all(np.isfinite(validation_radii)):
        raise ValueError("The radius function must be real and finite across the interval")
    if np.any(validation_radii < -1e-10):
        raise ValueError("A 3D radius must be nonnegative across the interval")

    profile_x = np.linspace(a, b, profile_points)
    with np.errstate(divide="ignore", invalid="ignore", over="ignore"):
        radii = np.asarray(function(profile_x), dtype=float)
    if radii.shape == ():
        radii = np.full(profile_x.shape, float(radii))
    if radii.shape != profile_x.shape or not np.all(np.isfinite(radii)):
        raise ValueError("The radius function must be real and finite across the interval")
    if np.any(radii < -1e-10):
        raise ValueError("A 3D radius must be nonnegative across the interval")
    radii = np.maximum(radii, 0)

    angles = np.linspace(0, 2 * np.pi, angular_points)
    angle_grid, axial_grid = np.meshgrid(angles, profile_x, indexing="ij")
    radius_grid = np.broadcast_to(radii, axial_grid.shape)
    surface_x = np.broadcast_to(axial_grid, angle_grid.shape)
    surface_y = radius_grid * np.cos(angle_grid)
    surface_z = radius_grid * np.sin(angle_grid)
    return surface_x, surface_y, surface_z, profile_x, radii


def trapezoidal(expression, a, b, n):
    xs, ys, h = _sample(expression, a, b, n)
    rows=[]
    running=0.0
    for i,(x,y) in enumerate(zip(xs,ys)):
        weight=1 if i in (0,n) else 2
        contribution=(h/2)*weight*y
        running += contribution
        rows.append({"i":i,"x":x,"f(x)":y,"weight":weight,"contribution":contribution,"running_sum":running})
    return running, h, xs, ys, rows


def simpson_one_third(expression,a,b,n):
    if not isinstance(n, (int, np.integer)) or n < 2 or n%2:
        raise ValueError("Simpson 1/3 requires an even number of subintervals")
    xs,ys,h=_sample(expression,a,b,n)
    rows=[]
    running=0.0
    for i,(x,y) in enumerate(zip(xs,ys)):
        weight=1 if i in (0,n) else (4 if i%2 else 2)
        contribution=h/3*weight*y
        running += contribution
        rows.append({"i":i,"x":x,"f(x)":y,"weight":weight,"contribution":contribution,"running_sum":running})
    return running,h,xs,ys,rows


def simpson_three_eighth(expression,a,b,n):
    if not isinstance(n, (int, np.integer)) or n<3 or n%3:
        raise ValueError("Simpson 3/8 requires the number of subintervals to be divisible by 3")
    xs,ys,h=_sample(expression,a,b,n)
    rows=[]
    running=0.0
    for i,(x,y) in enumerate(zip(xs,ys)):
        weight=1 if i in (0,n) else (3 if i%3 else 2)
        contribution=3*h/8*weight*y
        running += contribution
        rows.append({"i":i,"x":x,"f(x)":y,"weight":weight,"contribution":contribution,"running_sum":running})
    return running,h,xs,ys,rows


def exact_integral(expression,a,b):
    a, b = _validate_interval(a, b)
    x=sp.Symbol("x")
    expr=parse_math_expression(expression)
    value=sp.integrate(expr,(x,a,b))
    if value.free_symbols or value.has(sp.Integral):
        return None
    try:
        result = complex(sp.N(value))
    except (TypeError, ValueError, OverflowError) as exc:
        raise ValueError("Exact integral is not a finite real number") from exc
    if not np.isfinite(result.real) or not np.isfinite(result.imag):
        raise ValueError("Exact integral is divergent or non-finite")
    if abs(result.imag) > 1e-10:
        raise ValueError("Exact integral is not real on the selected interval")
    return float(result.real)


def general_quadrature(expression,a,b,n):
    return trapezoidal(expression,a,b,n)
