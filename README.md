# MATHMORPH 3D — Integration

**Transforming Equations into 3D Reality.**

The application is focused on definite integration. It accepts a mathematical function and finite limits, plots the integrand in 2D and as an interactive signed 3D graph, calculates trapezoidal and Simpson-rule approximations, compares supported methods, displays sample-by-sample working, and saves integration history. An optional 3D preview revolves `f(x)` around the x-axis with `f(x)` interpreted as a nonnegative radius. This is a geometric visualization only: the integration result remains `∫ f(x) dx`, not the solid's volume.

## Run the Streamlit application

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
streamlit run app.py
```

Choose **Calculator** to evaluate an integral or **History** to review and export saved integration calculations.

## Numerical methods

- Trapezoidal rule: any positive integer number of subintervals.
- Simpson 1/3 rule: an even number of subintervals.
- Simpson 3/8 rule: a multiple of three subintervals.
- Method comparison: runs every rule compatible with the selected subinterval count.
- Symbolic definite integration: shown when SymPy returns a finite real value.

Example: `sin(x)` from `0` to `pi` has exact integral `2`.

The expression parser accepts arithmetic, `^` or `**` powers, `pi`, `e`, and whitelisted functions including trigonometric and hyperbolic functions, `sqrt`, `abs`, `exp`, `floor`, `ceil`, and natural, base-2, or base-10 logarithms. Use `log(x, base)` for a custom logarithm base. Python statements, attributes, and unsupported syntax are rejected.

The static browser page updates both 2D and 3D graphs when the function, limits, or number of subintervals changes. Its visible examples include clickable presets for cylinders, cones, spheres, ellipsoids, paraboloids, hyperboloids, bells, frustums, hourglasses, wavy tubes, trigonometric and logarithmic curves, and more. Clicking an example name or equation loads its function and limits, updates the graph, calculates the integral, and scrolls to the visualization. The 2D and 3D graphs appear first, followed by the optional surface of revolution and numerical results. Alphabet presets A–Z use multiple `f(x)` stroke equations, each with its own x interval; the strokes are plotted together on the x-axis in 2D and extruded into 3D. These multi-function letter outlines are visual examples, not a single integrand, so they cannot be numerically integrated as one function. Selecting a shape opens its 3D surface-of-revolution preview. The 3D function graph supports negative values; its sample points reflect the selected subinterval count. The surface-of-revolution preview instead treats `f(x)` as a radius and requires it to remain nonnegative. It does not calculate the solid's volume.

## Static integration page

The standalone browser page provides client-side numerical rules, a 2D integrand plot, and an interactive 3D surface preview:

```powershell
.\.venv\Scripts\python.exe -m http.server 8080 --directory frontend
```

Open `http://127.0.0.1:8080`. Drag the 3D preview to rotate it and scroll to zoom. This static page calculates numerical approximations locally; symbolic integration and persistent history are available in the Streamlit application.

## Tests

```powershell
.\.venv\Scripts\python.exe -m pytest -q test_integration.py -p no:cacheprovider
```
"# math" 
"# equation-into-3D-graphical-representation" 
"# equation-into-3D-graphical-representation" 
