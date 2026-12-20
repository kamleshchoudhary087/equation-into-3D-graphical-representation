# Integration Application Architecture

```mermaid
flowchart LR
    UI[Streamlit app.py] --> NI[numerical_integration.py]
    UI --> DB[database.py]
    NI --> PARSER[math_parser.py · AST allowlist]
    PARSER --> SYMBOLIC[SymPy]
    NI --> ARRAYS[NumPy]
    UI --> CHARTS[Plotly 2D integrand and 3D preview]
    DB --> SQLITE[(SQLite integration history)]
```

The Streamlit calculator is the primary integration interface. Its optional 3D view treats a nonnegative `f(x)` as the radius of a surface revolved around the x-axis; that preview does not change the one-dimensional integral being calculated. The static `frontend/` page performs the three quadrature rules in JavaScript, plots the integrand, and renders an interactive rotational surface locally. It does not call the Python application.

The Streamlit navigation contains only Calculator and History. History results are filtered to the Integration module; records from earlier versions' other labs remain in the database but are not shown.
