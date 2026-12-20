import json

import numpy as np
import pandas as pd
import plotly.graph_objects as go
import streamlit as st

from database import get_history, save_calculation
from numerical_integration import (
    exact_integral,
    parse_function,
    revolution_surface,
    simpson_one_third,
    simpson_three_eighth,
    trapezoidal,
)


def plot_integrand(expression, lower, upper):
    _, function = parse_function(expression)
    if lower == upper:
        raise ValueError("Choose distinct integration limits")
    xs = np.linspace(lower, upper, 400)
    with np.errstate(divide="ignore", invalid="ignore", over="ignore"):
        ys = np.asarray(function(xs), dtype=float)
    if ys.shape == ():
        ys = np.full(xs.shape, float(ys))
    if ys.shape != xs.shape:
        raise ValueError("The function did not return one value per x")
    ys[~np.isfinite(ys)] = np.nan
    figure = go.Figure()
    figure.add_scatter(x=xs, y=ys, mode="lines", fill="tozeroy", name="f(x)")
    figure.add_hline(y=0, line_color="#94a3b8", line_width=1)
    figure.update_layout(
        title="Integrand over the selected interval",
        xaxis_title="x",
        yaxis_title="f(x)",
        margin={"l": 10, "r": 10, "t": 45, "b": 10},
    )
    st.plotly_chart(figure, use_container_width=True)


def plot_revolution(expression, lower, upper):
    surface_x, surface_y, surface_z, profile_x, profile_y = revolution_surface(
        expression, lower, upper
    )
    figure = go.Figure()
    figure.add_surface(
        x=surface_x,
        y=surface_y,
        z=surface_z,
        colorscale=[[0, "#167d99"], [0.5, "#53d7e0"], [1, "#b8fbf2"]],
        showscale=False,
        opacity=0.9,
        name="Surface formed by revolving f(x)",
        hovertemplate="x=%{x:.3g}<br>y=%{y:.3g}<br>z=%{z:.3g}<extra></extra>",
    )
    figure.add_scatter3d(
        x=profile_x,
        y=profile_y,
        z=np.zeros_like(profile_x),
        mode="lines",
        line={"color": "#ffffff", "width": 4},
        name="Radius profile f(x)",
    )
    figure.update_layout(
        title="f(x) revolved around the x-axis",
        scene={
            "xaxis_title": "x (axis of revolution)",
            "yaxis_title": "y",
            "zaxis_title": "z",
            "aspectmode": "data",
        },
        margin={"l": 0, "r": 0, "t": 45, "b": 0},
    )
    st.plotly_chart(figure, use_container_width=True)


def run_method(method, expression, lower, upper, intervals):
    methods = {
        "Trapezoidal": trapezoidal,
        "Simpson 1/3": simpson_one_third,
        "Simpson 3/8": simpson_three_eighth,
    }
    value, step, xs, ys, rows = methods[method](
        expression, lower, upper, intervals
    )
    return {
        "method": method,
        "value": float(value),
        "step": float(step),
        "xs": xs,
        "ys": ys,
        "rows": rows,
    }


st.set_page_config(page_title="MATHMORPH 3D | Integration", page_icon="∫", layout="wide")
st.markdown(
    """
    <style>
    .block-container {padding-top: 1.2rem;}
    [data-testid="stSidebar"] {background: linear-gradient(180deg,#10172a,#172554);}
    [data-testid="stSidebar"] * {color: #f8fafc !important;}
    .integration-hero {padding: 1.4rem; border-radius: 16px;
      background: linear-gradient(135deg,#2563eb,#7c3aed); color: white;}
    .metric-card {padding: 1rem; border-radius: 12px;
      border: 1px solid #e2e8f0; background: white;}
    </style>
    """,
    unsafe_allow_html=True,
)

st.sidebar.title("∫ MATHMORPH 3D")
st.sidebar.caption("Numerical Integration Laboratory")
view = st.sidebar.radio("Integration", ["Calculator", "History"])

if view == "Calculator":
    st.markdown(
        '<div class="integration-hero"><h1>Definite Integration</h1>'
        "<p>Approximate, compare and understand the area under a function.</p></div>",
        unsafe_allow_html=True,
    )
    st.latex(r"\int_a^b f(x)\,dx")
    st.info(
        "The 3D view treats f(x) as a radius and revolves the profile around the "
        "x-axis. It visualizes the shape only; the calculator still evaluates "
        "the one-dimensional integral ∫ f(x) dx, not the solid's volume."
    )
    with st.expander("Example radius equations for familiar shapes"):
        st.dataframe(
            pd.DataFrame(
                [
                    {"Shape": "Cylinder (r=2, length=5)", "f(x)": "2", "Limits": "0 to 5"},
                    {"Shape": "Cone (r=2, h=5)", "f(x)": "(2/5)*x", "Limits": "0 to 5"},
                    {"Shape": "Sphere (r=2)", "f(x)": "sqrt(4-x^2)", "Limits": "-2 to 2"},
                    {"Shape": "Paraboloid (height=4)", "f(x)": "sqrt(x)", "Limits": "0 to 4"},
                    {"Shape": "Hourglass (a=2)", "f(x)": "abs(x)", "Limits": "-2 to 2"},
                ]
            ),
            hide_index=True,
            use_container_width=True,
        )

    with st.form("integration_calculator"):
        expression = st.text_input(
            "Function f(x)",
            value="sin(x)",
            help=(
                "Enter trig or hyperbolic functions, sqrt, abs, exp, floor, ceil, "
                "or log/log2/log10. Use log(x, base) for another logarithm base."
            ),
        )
        col_a, col_b, col_n = st.columns(3)
        lower = col_a.number_input("Lower limit a", value=0.0)
        upper = col_b.number_input("Upper limit b", value=float(np.pi))
        intervals = col_n.number_input(
            "Subintervals", min_value=1, max_value=1000, value=10, step=1
        )
        method = st.radio(
            "Numerical method",
            ["Trapezoidal", "Simpson 1/3", "Simpson 3/8", "Compare methods"],
            horizontal=True,
        )
        submitted = st.form_submit_button("Calculate integral", type="primary")

    signature = (expression, float(lower), float(upper), int(intervals), method)
    if submitted:
        try:
            exact = exact_integral(expression, lower, upper)
            method_names = (
                ["Trapezoidal", "Simpson 1/3", "Simpson 3/8"]
                if method == "Compare methods"
                else [method]
            )
            results = []
            method_errors = []
            for name in method_names:
                try:
                    results.append(
                        run_method(name, expression, lower, upper, int(intervals))
                    )
                except ValueError as exc:
                    if method != "Compare methods":
                        raise
                    method_errors.append("{}: {}".format(name, exc))
            if not results:
                raise ValueError("; ".join(method_errors) or "No method could be calculated")
            st.session_state["integration_result"] = {
                "signature": signature,
                "exact": exact,
                "results": results,
                "method_errors": method_errors,
            }
            save_calculation(
                "Integration",
                method,
                json.dumps(
                    {
                        "expression": expression,
                        "lower": lower,
                        "upper": upper,
                        "subintervals": intervals,
                    }
                ),
                json.dumps(
                    [{"method": item["method"], "value": item["value"]} for item in results]
                ),
            )
        except (ValueError, ArithmeticError, TypeError) as exc:
            st.session_state.pop("integration_result", None)
            st.error(str(exc))

    profile_tab, solid_tab = st.tabs(["2D integrand", "3D shape preview"])
    with profile_tab:
        try:
            plot_integrand(expression, lower, upper)
        except (ValueError, ArithmeticError, TypeError) as exc:
            st.warning("Integrand graph unavailable: {}".format(exc))
    with solid_tab:
        try:
            plot_revolution(expression, lower, upper)
            st.caption(
                "The curve is used as the radial distance from the x-axis. "
                "The radius must remain nonnegative over the selected interval."
            )
        except (ValueError, ArithmeticError, TypeError) as exc:
            st.warning("3D shape preview unavailable: {}".format(exc))

    result = st.session_state.get("integration_result")
    if result and result["signature"] == signature:
        st.subheader("Result")
        for item in result["results"]:
            st.metric(item["method"], "{:.12g}".format(item["value"]))
            st.caption("Step size h = {:.10g}".format(item["step"]))
            st.dataframe(pd.DataFrame(item["rows"]), use_container_width=True)
            csv = pd.DataFrame(item["rows"]).to_csv(index=False).encode("utf-8")
            st.download_button(
                "Download {} table".format(item["method"]),
                csv,
                file_name="integration_{}.csv".format(
                    item["method"].lower().replace(" ", "_").replace("/", "_")
                ),
                mime="text/csv",
                key="download_{}".format(item["method"]),
            )

        if result["exact"] is not None:
            st.success("Symbolic integral: {:.12g}".format(result["exact"]))
            comparison = pd.DataFrame(
                [
                    {
                        "Method": item["method"],
                        "Approximation": item["value"],
                        "Absolute error": abs(item["value"] - result["exact"]),
                    }
                    for item in result["results"]
                ]
            )
            st.dataframe(comparison, use_container_width=True)
        else:
            st.info("A finite closed-form result was unavailable for this integral.")

        if result["method_errors"]:
            for message in result["method_errors"]:
                st.warning(message)
        st.subheader("How the numerical result is formed")
        st.write("The interval is divided into equal widths h = (b - a) / n.")
        for item in result["results"]:
            if item["method"] == "Trapezoidal":
                st.latex(
                    r"T_n=\frac{h}{2}\left[f(x_0)+2\sum_{i=1}^{n-1}f(x_i)+f(x_n)\right]"
                )
            elif item["method"] == "Simpson 1/3":
                st.latex(
                    r"S_{1/3}=\frac{h}{3}\left[f(x_0)+4\sum_{\text{odd }i}f(x_i)"
                    r"+2\sum_{\text{even }i}f(x_i)+f(x_n)\right]"
                )
            else:
                st.latex(
                    r"S_{3/8}=\frac{3h}{8}\left[f(x_0)+3\sum_{3\nmid i}f(x_i)"
                    r"+2\sum_{\substack{3\mid i\\0<i<n}}f(x_i)+f(x_n)\right]"
                )

elif view == "History":
    st.header("Integration History")
    rows = [item for item in get_history() if item["module"] == "Integration"]
    if rows:
        frame = pd.DataFrame(rows)
        st.dataframe(frame, use_container_width=True)
        st.download_button(
            "Download integration history",
            frame.to_csv(index=False).encode("utf-8"),
            file_name="integration_history.csv",
            mime="text/csv",
        )
    else:
        st.info("No integration calculations have been saved yet.")
