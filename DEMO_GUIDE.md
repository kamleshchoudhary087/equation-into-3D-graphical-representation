# MATHMORPH 3D Integration Demonstration

1. Start the application with `streamlit run app.py` and open **Calculator**.
2. Enter `sin(x)`, limits `0` and `pi`, and `10` subintervals.
3. Choose **Compare methods**. The graph shows the integrand, the table lists sample points and weighted contributions, and the result is compared with the symbolic integral `2`.
4. Open **3D shape preview**. Enter `sqrt(4-x^2)` with limits `-2` and `2` to see a sphere-shaped surface. Drag to rotate and scroll to zoom.
5. Explain that this is a geometric preview using `f(x)` as the radius; the calculator still evaluates `∫ f(x) dx`, not the solid volume.
6. Change the function to `x^2`, the limits to `0` and `2`, and choose Simpson 1/3. Explain why this rule requires an even number of subintervals.
7. Choose **History** to inspect saved integration runs or export the CSV.

The static browser page can also be started with `python -m http.server 8080 --directory frontend`; it demonstrates the numerical rules and graph without a Python backend.
