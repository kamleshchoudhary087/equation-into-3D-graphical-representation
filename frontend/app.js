const menuButton = document.querySelector(".menu-button");
const sidebar = document.querySelector(".sidebar");
if (menuButton && sidebar) {
  menuButton.addEventListener("click", () => sidebar.classList.toggle("open"));
}

function compileExpression(source) {
  source = source.trim().replace(/^y\s*=\s*/i, "");
  const tokenPattern = /\s*(?:(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[A-Za-z_]\w*|\*\*|[+\-*/%^(),])/y;
  const values = [];
  let token;
  while (tokenPattern.lastIndex < source.length) {
    token = tokenPattern.exec(source);
    if (!token) throw new Error(`Unsupported character near "${source.slice(tokenPattern.lastIndex).trim().slice(0, 12)}".`);
    values.push(token[0].trim());
  }
  if (!values.length) throw new Error("Enter a mathematical expression.");
  if (values.length > 128) throw new Error("Expression is too complex.");

  let position = 0;
  const functions = {
    sin: Math.sin, cos: Math.cos, tan: Math.tan,
    asin: Math.asin, acos: Math.acos, atan: Math.atan,
    sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
    asinh: Math.asinh, acosh: Math.acosh, atanh: Math.atanh,
    sqrt: Math.sqrt, abs: Math.abs, exp: Math.exp,
    log: Math.log, ln: Math.log, log10: Math.log10, log2: Math.log2,
    floor: Math.floor, ceil: Math.ceil,
  };

  function primary(x) {
    const part = values[position++];
    if (part === "(") {
      const value = expression(x);
      if (values[position++] !== ")") throw new Error("Missing closing parenthesis.");
      return value;
    }
    if (!part) throw new Error("Incomplete expression.");
    if (/^(?:\d|\.)/.test(part)) return Number(part);
    if (part === "x") return x;
    if (part === "pi") return Math.PI;
    if (part === "e") return Math.E;
    if (Object.prototype.hasOwnProperty.call(functions, part)) {
      if (values[position++] !== "(") throw new Error(`Use ${part}(...) for functions.`);
      const argument = expression(x);
      let base;
      if (values[position] === ",") {
        position++;
        if (part !== "log") throw new Error(`${part} accepts one argument.`);
        base = expression(x);
      }
      if (values[position++] !== ")") throw new Error("Missing closing parenthesis.");
      return base === undefined ? functions[part](argument) : Math.log(argument) / Math.log(base);
    }
    throw new Error(`Unsupported symbol: ${part}`);
  }

  function power(x) {
    const left = primary(x);
    if (values[position] === "^" || values[position] === "**") {
      position++;
      return left ** unary(x);
    }
    return left;
  }

  function unary(x) {
    if (values[position] === "+") { position++; return unary(x); }
    if (values[position] === "-") { position++; return -unary(x); }
    return power(x);
  }

  function term(x) {
    let value = unary(x);
    while (["*", "/", "%"].includes(values[position])) {
      const operator = values[position++];
      const next = unary(x);
      value = operator === "*" ? value * next : operator === "/" ? value / next : value % next;
    }
    return value;
  }

  function expression(x) {
    let value = term(x);
    while (values[position] === "+" || values[position] === "-") {
      const operator = values[position++];
      const next = term(x);
      value = operator === "+" ? value + next : value - next;
    }
    return value;
  }

  return (x) => {
    position = 0;
    const result = expression(x);
    if (position !== values.length) throw new Error(`Unexpected token: ${values[position]}`);
    return result;
  };
}

function clearCanvas(canvas) {
  const context = canvas.getContext("2d");
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, canvas.width, canvas.height);
}

function getOrbitCamera(canvas, property, redraw) {
  let camera = canvas[property];
  if (!camera) {
    camera = { yaw: -0.62, pitch: 0.55, zoom: 1, drag: null, redraw: null };
    canvas[property] = camera;
    canvas.style.cursor = "grab";
    canvas.style.touchAction = "none";
    canvas.addEventListener("pointerdown", (event) => {
      camera.drag = { x: event.clientX, y: event.clientY };
      canvas.setPointerCapture(event.pointerId);
      canvas.style.cursor = "grabbing";
    });
    canvas.addEventListener("pointermove", (event) => {
      if (!camera.drag) return;
      camera.yaw += (event.clientX - camera.drag.x) * 0.01;
      camera.pitch = Math.max(-1.25, Math.min(1.25, camera.pitch + (event.clientY - camera.drag.y) * 0.01));
      camera.drag = { x: event.clientX, y: event.clientY };
      camera.redraw();
    });
    const release = () => { camera.drag = null; canvas.style.cursor = "grab"; };
    canvas.addEventListener("pointerup", release);
    canvas.addEventListener("pointercancel", release);
    canvas.addEventListener("wheel", (event) => {
      event.preventDefault();
      camera.zoom = Math.max(0.55, Math.min(2.6, camera.zoom * (event.deltaY < 0 ? 1.08 : 0.92)));
      camera.redraw();
    }, { passive: false });
    canvas.addEventListener("dblclick", () => {
      camera.yaw = -0.62;
      camera.pitch = 0.55;
      camera.zoom = 1;
      camera.redraw();
    });
  }
  camera.redraw = redraw;
  return camera;
}

function resetOrbitCamera(canvas, property) {
  const camera = canvas[property];
  if (!camera) return;
  camera.yaw = -0.62;
  camera.pitch = 0.55;
  camera.zoom = 1;
  camera.redraw();
}

function isHeartExpression(expression) {
  return expression.replace(/\s+/g, "").toLowerCase() === "sqrt(1-(abs(x)-1)^2)";
}

function heartPoint(t) {
  const x = 16 * Math.sin(t) ** 3;
  const y = 13 * Math.cos(t)
    - 5 * Math.cos(2 * t)
    - 2 * Math.cos(3 * t)
    - Math.cos(4 * t);
  return { x: x / 17, y: y / 17 };
}

function drawHeartGraph(canvas, count) {
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(320, Math.floor(rect.width));
  const height = 340;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  canvas.style.height = `${height}px`;
  const context = canvas.getContext("2d");
  context.scale(ratio, ratio);
  context.clearRect(0, 0, width, height);

  const left = 54;
  const right = width - 18;
  const top = 18;
  const bottom = height - 42;
  const px = (x) => left + (x + 1.08) / 2.16 * (right - left);
  const py = (y) => bottom - (y + 1.05) / 2.10 * (bottom - top);

  const points = [];
  for (let index = 0; index <= 240; index++) {
    points.push(heartPoint(2 * Math.PI * index / 240));
  }

  context.beginPath();
  points.forEach((point, index) => {
    if (index === 0) context.moveTo(px(point.x), py(point.y));
    else context.lineTo(px(point.x), py(point.y));
  });
  context.closePath();
  context.fillStyle = "rgba(83, 215, 224, .18)";
  context.fill();
  context.strokeStyle = "#59dce3";
  context.lineWidth = 3;
  context.stroke();

  context.fillStyle = "#f4ffff";
  context.strokeStyle = "#12313b";
  context.lineWidth = 1;
  const markerRadius = count > 100 ? 1.5 : 2.5;
  for (let index = 0; index <= count; index++) {
    const point = heartPoint(2 * Math.PI * index / count);
    context.beginPath();
    context.arc(px(point.x), py(point.y), markerRadius, 0, 2 * Math.PI);
    context.fill();
    context.stroke();
  }

  context.strokeStyle = "rgba(180, 203, 218, .55)";
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(left, py(0));
  context.lineTo(right, py(0));
  context.moveTo(px(0), top);
  context.lineTo(px(0), bottom);
  context.stroke();

  context.fillStyle = "#9bb0c2";
  context.font = "12px Segoe UI, sans-serif";
  context.fillText("Heart outline", 10, top + 8);
  context.fillText("-1.08", left, height - 14);
  context.textAlign = "right";
  context.fillText("1.08", right, height - 14);
}

function drawIntegralGraph(canvas, fn, lower, upper, count, expression = "") {
  if (isHeartExpression(expression)) {
    drawHeartGraph(canvas, count);
    return;
  }
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(320, Math.floor(rect.width));
  const height = 340;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  canvas.style.height = `${height}px`;
  const context = canvas.getContext("2d");
  context.scale(ratio, ratio);
  context.clearRect(0, 0, width, height);

  const points = [];
  for (let index = 0; index <= 400; index++) {
    const x = lower + (upper - lower) * index / 400;
    let y;
    try { y = fn(x); } catch { y = NaN; }
    points.push({ x, y: Number.isFinite(y) ? y : NaN });
  }
  const finite = points.filter((point) => Number.isFinite(point.y));
  if (!finite.length) throw new Error("No finite function values in the selected interval.");

  let yMin = Math.min(0, ...finite.map((point) => point.y));
  let yMax = Math.max(0, ...finite.map((point) => point.y));
  if (yMin === yMax) { yMin -= 1; yMax += 1; }
  const padding = (yMax - yMin) * 0.08;
  yMin -= padding;
  yMax += padding;
  const left = 54;
  const right = width - 18;
  const top = 18;
  const bottom = height - 42;
  const px = (x) => left + (x - lower) / (upper - lower) * (right - left);
  const py = (y) => bottom - (y - yMin) / (yMax - yMin) * (bottom - top);
  const zeroY = py(0);

  context.fillStyle = "rgba(83, 215, 224, .16)";
  let segment = [];
  const fillSegment = () => {
    if (!segment.length) return;
    context.beginPath();
    context.moveTo(px(segment[0].x), zeroY);
    segment.forEach((point) => context.lineTo(px(point.x), py(point.y)));
    context.lineTo(px(segment[segment.length - 1].x), zeroY);
    context.closePath();
    context.fill();
    segment = [];
  };
  points.forEach((point) => {
    if (!Number.isFinite(point.y)) { fillSegment(); return; }
    segment.push(point);
  });
  fillSegment();

  context.strokeStyle = "rgba(180, 203, 218, .55)";
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(left, zeroY);
  context.lineTo(right, zeroY);
  if (lower <= 0 && upper >= 0) {
    context.moveTo(px(0), top);
    context.lineTo(px(0), bottom);
  }
  context.stroke();

  context.strokeStyle = "#59dce3";
  context.lineWidth = 2.5;
  context.beginPath();
  let started = false;
  points.forEach((point) => {
    if (!Number.isFinite(point.y)) { started = false; return; }
    if (!started) { context.moveTo(px(point.x), py(point.y)); started = true; }
    else context.lineTo(px(point.x), py(point.y));
  });
  context.stroke();

  context.fillStyle = "#f4ffff";
  context.strokeStyle = "#12313b";
  context.lineWidth = 1;
  const markerRadius = count > 100 ? 1.5 : 2.5;
  for (let index = 0; index <= count; index++) {
    const x = lower + (upper - lower) * index / count;
    const y = fn(x);
    if (!Number.isFinite(y)) continue;
    context.beginPath();
    context.arc(px(x), py(y), markerRadius, 0, 2 * Math.PI);
    context.fill();
    context.stroke();
  }

  context.fillStyle = "#9bb0c2";
  context.font = "12px Segoe UI, sans-serif";
  context.fillText(lower.toPrecision(4), left, height - 14);
  context.textAlign = "right";
  context.fillText(upper.toPrecision(4), right, height - 14);
  context.textAlign = "left";
  context.fillText("f(x)", 10, top + 8);
  context.fillText("0", left - 18, zeroY + 4);
}

function drawHeartFunctionSurface(canvas, count) {
  const camera = getOrbitCamera(
    canvas,
    "_functionGraphCamera",
    () => drawHeartFunctionSurface(canvas, count),
  );
  const bounds = canvas.getBoundingClientRect();
  const width = Math.max(320, Math.floor(bounds.width));
  const height = 340;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  canvas.style.height = `${height}px`;
  const context = canvas.getContext("2d");
  context.scale(ratio, ratio);
  context.clearRect(0, 0, width, height);

  const outlineCount = 120;
  const depthCount = 10;
  const outline = [];
  for (let index = 0; index <= outlineCount; index++) {
    const point = heartPoint(2 * Math.PI * index / outlineCount);
    outline.push({ x: point.x * 1.35, z: point.y * 1.35 });
  }
  const vertices = [];
  for (let depthIndex = 0; depthIndex <= depthCount; depthIndex++) {
    const y = -0.48 + 0.96 * depthIndex / depthCount;
    vertices.push(outline.map((point) => ({ x: point.x, y, z: point.z })));
  }

  const cosYaw = Math.cos(camera.yaw);
  const sinYaw = Math.sin(camera.yaw);
  const cosPitch = Math.cos(camera.pitch);
  const sinPitch = Math.sin(camera.pitch);
  const scale = Math.min(width * 0.34, height * 0.34) * camera.zoom;
  const project = ({ x, y, z }) => {
    const rotatedX = x * cosYaw - z * sinYaw;
    const rotatedZ = x * sinYaw + z * cosYaw;
    const vertical = y * cosPitch - rotatedZ * sinPitch;
    const depth = y * sinPitch + rotatedZ * cosPitch;
    return { x: width / 2 + rotatedX * scale, y: height * 0.54 - vertical * scale, depth };
  };

  const faces = [];
  for (let depthIndex = 0; depthIndex < depthCount; depthIndex++) {
    for (let index = 0; index < outlineCount; index++) {
      const points = [
        project(vertices[depthIndex][index]),
        project(vertices[depthIndex][index + 1]),
        project(vertices[depthIndex + 1][index + 1]),
        project(vertices[depthIndex + 1][index]),
      ];
      const depth = points.reduce((sum, point) => sum + point.depth, 0) / points.length;
      faces.push({ points, depth, depthIndex, index });
    }
  }
  faces.sort((left, right) => left.depth - right.depth);
  const wireframe = document.querySelector("[data-function-wireframe]").checked;
  faces.forEach(({ points, depthIndex, index }) => {
    context.beginPath();
    context.moveTo(points[0].x, points[0].y);
    points.slice(1).forEach((point) => context.lineTo(point.x, point.y));
    context.closePath();
    context.fillStyle = "rgba(49, 174, 193, .48)";
    context.fill();
    if (wireframe && (depthIndex % 2 === 0 || index % 12 === 0)) {
      context.strokeStyle = "rgba(156, 247, 241, .48)";
      context.lineWidth = 0.7;
      context.stroke();
    }
  });

  for (let depthIndex = 0; depthIndex <= depthCount; depthIndex += depthCount) {
    context.beginPath();
    vertices[depthIndex].forEach((point, index) => {
      const projected = project(point);
      if (index === 0) context.moveTo(projected.x, projected.y);
      else context.lineTo(projected.x, projected.y);
    });
    context.closePath();
    context.strokeStyle = "#f4ffff";
    context.lineWidth = 2;
    context.stroke();
  }

  context.fillStyle = "#91a8ba";
  context.font = "11px Segoe UI, sans-serif";
  context.fillText("Closed parametric heart outline", 12, height - 12);
}

function drawFunctionSurface(canvas, fn, lower, upper, count, expression = "") {
  if (isHeartExpression(expression)) {
    drawHeartFunctionSurface(canvas, count);
    return;
  }
  const camera = getOrbitCamera(
    canvas,
    "_functionGraphCamera",
    () => drawFunctionSurface(canvas, fn, lower, upper, count),
  );
  const bounds = canvas.getBoundingClientRect();
  const width = Math.max(320, Math.floor(bounds.width));
  const height = 340;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  canvas.style.height = `${height}px`;
  const context = canvas.getContext("2d");
  context.scale(ratio, ratio);
  context.clearRect(0, 0, width, height);

  const profileCount = 96;
  const depthCount = 18;
  const profile = [];
  let maxHeight = 0;
  for (let index = 0; index <= profileCount; index++) {
    const x = lower + (upper - lower) * index / profileCount;
    let value;
    try { value = fn(x); } catch { value = NaN; }
    if (Number.isFinite(value)) maxHeight = Math.max(maxHeight, Math.abs(value));
    profile.push({ x, value: Number.isFinite(value) ? value : NaN });
  }
  if (!Number.isFinite(maxHeight) || !profile.some((point) => Number.isFinite(point.value))) {
    throw new Error("No finite function values in the selected interval.");
  }
  const heightScale = 1.35 / (maxHeight || 1);
  const vertices = [];
  for (let depthIndex = 0; depthIndex <= depthCount; depthIndex++) {
    const depth = -0.7 + 1.4 * depthIndex / depthCount;
    vertices.push(profile.map(({ x, value }) => ({
      x: -1.55 + 3.1 * (x - lower) / (upper - lower),
      y: depth,
      z: Number.isFinite(value) ? value * heightScale : NaN,
      value,
    })));
  }

  const cosYaw = Math.cos(camera.yaw);
  const sinYaw = Math.sin(camera.yaw);
  const cosPitch = Math.cos(camera.pitch);
  const sinPitch = Math.sin(camera.pitch);
  const scale = Math.min(width * 0.34, height * 0.34) * camera.zoom;
  const project = ({ x, y, z }) => {
    const rotatedX = x * cosYaw - z * sinYaw;
    const rotatedZ = x * sinYaw + z * cosYaw;
    const vertical = y * cosPitch - rotatedZ * sinPitch;
    const depth = y * sinPitch + rotatedZ * cosPitch;
    return { x: width / 2 + rotatedX * scale, y: height * 0.52 - vertical * scale, depth };
  };

  const faces = [];
  for (let depthIndex = 0; depthIndex < depthCount; depthIndex++) {
    for (let index = 0; index < profileCount; index++) {
      const verticesForFace = [
        vertices[depthIndex][index],
        vertices[depthIndex][index + 1],
        vertices[depthIndex + 1][index + 1],
        vertices[depthIndex + 1][index],
      ];
      if (verticesForFace.some((point) => !Number.isFinite(point.value))) continue;
      const points = verticesForFace.map(project);
      const depth = points.reduce((sum, point) => sum + point.depth, 0) / points.length;
      const average = verticesForFace.reduce((sum, point) => sum + point.value, 0) / verticesForFace.length;
      faces.push({ points, depth, average, depthIndex, index });
    }
  }
  faces.sort((left, right) => left.depth - right.depth);
  const wireframe = document.querySelector("[data-function-wireframe]").checked;
  faces.forEach(({ points, average, depthIndex, index }) => {
    context.beginPath();
    context.moveTo(points[0].x, points[0].y);
    points.slice(1).forEach((point) => context.lineTo(point.x, point.y));
    context.closePath();
    context.fillStyle = average >= 0 ? "rgba(49, 174, 193, .58)" : "rgba(130, 103, 226, .58)";
    context.fill();
    if (wireframe && (depthIndex % 3 === 0 || index % 8 === 0)) {
      context.strokeStyle = "rgba(156, 247, 241, .48)";
      context.lineWidth = 0.7;
      context.stroke();
    }
  });

  context.beginPath();
  let curveStarted = false;
  vertices[Math.floor(depthCount / 2)].forEach((point) => {
    if (!Number.isFinite(point.value)) {
      curveStarted = false;
      return;
    }
    const projected = project(point);
    if (!curveStarted) {
      context.moveTo(projected.x, projected.y);
      curveStarted = true;
    } else {
      context.lineTo(projected.x, projected.y);
    }
  });
  context.strokeStyle = "#f4ffff";
  context.lineWidth = 2;
  context.stroke();

  const drawAxis = (start, end, label, offsetX, offsetY) => {
    const first = project(start);
    const last = project(end);
    context.strokeStyle = "rgba(234, 246, 250, .72)";
    context.lineWidth = 1.2;
    context.beginPath();
    context.moveTo(first.x, first.y);
    context.lineTo(last.x, last.y);
    context.stroke();
    context.fillStyle = "#e3f3f5";
    context.font = "12px Segoe UI, sans-serif";
    context.fillText(label, last.x + offsetX, last.y + offsetY);
  };
  drawAxis({ x: -1.65, y: 0, z: 0 }, { x: 1.65, y: 0, z: 0 }, "x", 5, 4);
  drawAxis({ x: 0, y: -0.8, z: 0 }, { x: 0, y: 0.8, z: 0 }, "depth", 5, 4);
  drawAxis({ x: 0, y: 0, z: -1.5 }, { x: 0, y: 0, z: 1.5 }, "f(x)", 5, -4);

  const markerRadius = count > 100 ? 1.4 : 2.3;
  for (let index = 0; index <= count; index++) {
    const x = lower + (upper - lower) * index / count;
    const value = fn(x);
    if (!Number.isFinite(value)) continue;
    const point = project({
      x: -1.55 + 3.1 * (x - lower) / (upper - lower),
      y: 0,
      z: value * heightScale,
    });
    context.beginPath();
    context.arc(point.x, point.y, markerRadius, 0, 2 * Math.PI);
    context.fillStyle = "#ffffff";
    context.fill();
  }
  context.fillStyle = "#91a8ba";
  context.font = "11px Segoe UI, sans-serif";
  context.fillText("f(x) is the height; depth is added to show the curve as a surface.", 12, height - 12);
}

function drawRevolvedSurface(canvas, fn, lower, upper) {
  const camera = getOrbitCamera(
    canvas,
    "_revolutionCamera",
    () => drawRevolvedSurface(canvas, fn, lower, upper),
  );

  const bounds = canvas.getBoundingClientRect();
  const width = Math.max(320, Math.floor(bounds.width));
  const height = 340;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  canvas.style.height = `${height}px`;
  const context = canvas.getContext("2d");
  context.scale(ratio, ratio);
  context.clearRect(0, 0, width, height);

  const profileCount = 64;
  const angleCount = 32;
  const profile = [];
  let maxRadius = 0;
  for (let index = 0; index <= profileCount; index++) {
    const x = lower + (upper - lower) * index / profileCount;
    const radius = fn(x);
    if (!Number.isFinite(radius) || radius < -1e-10) {
      throw new Error("The 3D preview needs a finite, nonnegative radius over the full interval.");
    }
    profile.push({ x, radius: Math.max(0, radius) });
    maxRadius = Math.max(maxRadius, radius);
  }
  const scaleUnit = Math.max(Math.abs(upper - lower), maxRadius * 2, 1e-8);
  const vertices = [];
  for (let angular = 0; angular <= angleCount; angular++) {
    const theta = 2 * Math.PI * angular / angleCount;
    const ring = profile.map(({ x, radius }) => ({
      x: (x - (lower + upper) / 2) / scaleUnit * 2.4,
      y: radius / scaleUnit * 2.4 * Math.cos(theta),
      z: radius / scaleUnit * 2.4 * Math.sin(theta),
    }));
    vertices.push(ring);
  }

  const cosYaw = Math.cos(camera.yaw);
  const sinYaw = Math.sin(camera.yaw);
  const cosPitch = Math.cos(camera.pitch);
  const sinPitch = Math.sin(camera.pitch);
  const scale = Math.min(width * 0.36, height * 0.36) * camera.zoom;
  const project = ({ x, y, z }) => {
    const rotatedX = x * cosYaw - z * sinYaw;
    const rotatedZ = x * sinYaw + z * cosYaw;
    const vertical = y * cosPitch - rotatedZ * sinPitch;
    const depth = y * sinPitch + rotatedZ * cosPitch;
    return { x: width / 2 + rotatedX * scale, y: height * 0.53 - vertical * scale, depth };
  };

  const faces = [];
  for (let angular = 0; angular < angleCount; angular++) {
    for (let index = 0; index < profileCount; index++) {
      const points = [
        project(vertices[angular][index]),
        project(vertices[angular][index + 1]),
        project(vertices[angular + 1][index + 1]),
        project(vertices[angular + 1][index]),
      ];
      const depth = points.reduce((sum, point) => sum + point.depth, 0) / points.length;
      faces.push({ points, depth, angular, index });
    }
  }
  faces.sort((left, right) => left.depth - right.depth);
  const wireframe = document.querySelector("[data-wireframe]").checked;
  faces.forEach(({ points, angular, index }) => {
    context.beginPath();
    context.moveTo(points[0].x, points[0].y);
    points.slice(1).forEach((point) => context.lineTo(point.x, point.y));
    context.closePath();
    const light = 0.34 + 0.22 * (0.5 + 0.5 * Math.sin(2 * Math.PI * angular / angleCount));
    context.fillStyle = `rgba(49, 174, 193, ${light})`;
    context.fill();
    if (wireframe && (angular % 4 === 0 || index % 8 === 0)) {
      context.strokeStyle = "rgba(156, 247, 241, .56)";
      context.lineWidth = 0.7;
      context.stroke();
    }
  });

  const axisStart = project({
    x: (lower - (lower + upper) / 2) / scaleUnit * 2.4, y: 0, z: 0,
  });
  const axisEnd = project({
    x: (upper - (lower + upper) / 2) / scaleUnit * 2.4, y: 0, z: 0,
  });
  context.strokeStyle = "rgba(234, 246, 250, .88)";
  context.lineWidth = 1.5;
  context.beginPath();
  context.moveTo(axisStart.x, axisStart.y);
  context.lineTo(axisEnd.x, axisEnd.y);
  context.stroke();
  context.fillStyle = "#e3f3f5";
  context.font = "12px Segoe UI, sans-serif";
  const axisLabel = "x-axis";
  const axisLabelX = Math.min(width - context.measureText(axisLabel).width - 8, axisEnd.x + 7);
  context.fillText(axisLabel, axisLabelX, axisEnd.y + 4);
  context.fillStyle = "#91a8ba";
  context.fillText("Drag to rotate · scroll to zoom", 14, height - 14);
}

const ruleDefinitions = {
  trapezoidal: {
    label: "Trapezoidal rule",
    factor: (h) => h / 2,
    weight: (index, count) => index === 0 || index === count ? 1 : 2,
    valid: (count) => count >= 1,
    condition: "requires at least one subinterval",
    formula: "Tₙ = h/2 [f(x₀) + 2Σf(xᵢ) + f(xₙ)]",
  },
  simpson13: {
    label: "Simpson 1/3 rule",
    factor: (h) => h / 3,
    weight: (index, count) => index === 0 || index === count ? 1 : index % 2 ? 4 : 2,
    valid: (count) => count >= 2 && count % 2 === 0,
    condition: "requires a positive even number of subintervals",
    formula: "S₁/₃ = h/3 [f(x₀) + 4Σf(xᵢ)odd + 2Σf(xᵢ)even + f(xₙ)]",
  },
  simpson38: {
    label: "Simpson 3/8 rule",
    factor: (h) => 3 * h / 8,
    weight: (index, count) => index === 0 || index === count ? 1 : index % 3 === 0 ? 2 : 3,
    valid: (count) => count >= 3 && count % 3 === 0,
    condition: "requires at least three subintervals, divisible by three",
    formula: "S₃/₈ = 3h/8 [f(x₀) + 3Σf(xᵢ) + 2Σf(x₃ᵢ) + f(xₙ)]",
  },
};

function calculateRule(fn, lower, upper, count, key) {
  const rule = ruleDefinitions[key];
  if (!rule.valid(count)) throw new Error(`${rule.label} ${rule.condition}.`);
  const step = (upper - lower) / count;
  const rows = [];
  let weightedSum = 0;
  for (let index = 0; index <= count; index++) {
    const x = lower + index * step;
    const y = fn(x);
    if (!Number.isFinite(y)) throw new Error(`f(x) is not finite at x = ${x}.`);
    const weight = rule.weight(index, count);
    const contribution = weight * y;
    weightedSum += contribution;
    rows.push({ index, x, y, weight, contribution });
  }
  const value = rule.factor(step) * weightedSum;
  if (!Number.isFinite(value)) throw new Error("The integral approximation is not finite.");
  return { key, label: rule.label, formula: rule.formula, value, step, weightedSum, rows };
}

function addResultCard(container, result) {
  const card = document.createElement("article");
  card.className = "result-card";
  const heading = document.createElement("h3");
  heading.textContent = result.label;
  const value = document.createElement("p");
  value.className = "result-value";
  value.textContent = result.value.toPrecision(12);
  const formula = document.createElement("p");
  formula.className = "result-caption";
  formula.textContent = `${result.formula} = ${result.value.toPrecision(10)}`;
  const step = document.createElement("p");
  step.className = "result-caption";
  step.textContent = `h = ${(result.step).toPrecision(8)} · weighted sum = ${result.weightedSum.toPrecision(10)}`;
  const download = document.createElement("button");
  download.type = "button";
  download.className = "secondary-button";
  download.textContent = "Download calculation table";
  download.addEventListener("click", () => downloadTable(result));
  card.append(heading, value, formula, step, download);
  container.append(card);
}

function downloadTable(result) {
  const rows = [
    ["i", "x", "f(x)", "weight", "weighted contribution"],
    ...result.rows.map((row) => [row.index, row.x, row.y, row.weight, row.contribution]),
  ];
  const csv = rows.map((row) => row.join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `integration-${result.key}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

const alphabetStrokePaths = {
  A: [[[0.08, 0.06], [0.5, 0.94], [0.92, 0.06]], [[0.27, 0.43], [0.73, 0.43]]],
  B: [[[0.12, 0.06], [0.12, 0.94]], [[0.12, 0.94], [0.68, 0.94], [0.9, 0.82], [0.9, 0.65], [0.68, 0.51], [0.12, 0.51]], [[0.12, 0.51], [0.7, 0.51], [0.92, 0.38], [0.92, 0.2], [0.7, 0.06], [0.12, 0.06]]],
  C: [[[0.9, 0.84], [0.73, 0.94], [0.34, 0.94], [0.12, 0.76], [0.08, 0.5], [0.12, 0.24], [0.34, 0.06], [0.73, 0.06], [0.9, 0.16]]],
  D: [[[0.12, 0.06], [0.12, 0.94], [0.58, 0.94], [0.84, 0.78], [0.92, 0.5], [0.84, 0.22], [0.58, 0.06], [0.12, 0.06]]],
  E: [[[0.88, 0.94], [0.12, 0.94], [0.12, 0.06], [0.9, 0.06]], [[0.12, 0.51], [0.72, 0.51]]],
  F: [[[0.12, 0.06], [0.12, 0.94], [0.9, 0.94]], [[0.12, 0.51], [0.72, 0.51]]],
  G: [[[0.9, 0.82], [0.72, 0.94], [0.34, 0.94], [0.12, 0.76], [0.08, 0.5], [0.12, 0.24], [0.34, 0.06], [0.72, 0.06], [0.9, 0.18], [0.9, 0.5], [0.58, 0.5]]],
  H: [[[0.12, 0.06], [0.12, 0.94]], [[0.88, 0.06], [0.88, 0.94]], [[0.12, 0.5], [0.88, 0.5]]],
  I: [[[0.18, 0.94], [0.82, 0.94]], [[0.5, 0.94], [0.5, 0.06]], [[0.18, 0.06], [0.82, 0.06]]],
  J: [[[0.18, 0.94], [0.9, 0.94]], [[0.78, 0.94], [0.78, 0.24], [0.62, 0.06], [0.32, 0.06], [0.12, 0.2]]],
  K: [[[0.14, 0.06], [0.14, 0.94]], [[0.86, 0.94], [0.14, 0.48], [0.9, 0.06]]],
  L: [[[0.14, 0.94], [0.14, 0.06], [0.9, 0.06]]],
  M: [[[0.08, 0.06], [0.08, 0.94], [0.5, 0.48], [0.92, 0.94], [0.92, 0.06]]],
  N: [[[0.12, 0.06], [0.12, 0.94], [0.88, 0.06], [0.88, 0.94]]],
  O: [],
  P: [[[0.12, 0.06], [0.12, 0.94]], [[0.12, 0.94], [0.68, 0.94], [0.9, 0.8], [0.9, 0.64], [0.68, 0.5], [0.12, 0.5]]],
  Q: [],
  R: [[[0.12, 0.06], [0.12, 0.94]], [[0.12, 0.94], [0.68, 0.94], [0.9, 0.8], [0.9, 0.64], [0.68, 0.5], [0.12, 0.5]], [[0.52, 0.5], [0.92, 0.06]]],
  S: [[[0.9, 0.82], [0.72, 0.94], [0.3, 0.94], [0.1, 0.78], [0.16, 0.6], [0.82, 0.42], [0.9, 0.24], [0.7, 0.06], [0.28, 0.06], [0.08, 0.18]]],
  T: [[[0.08, 0.94], [0.92, 0.94]], [[0.5, 0.94], [0.5, 0.06]]],
  U: [[[0.12, 0.94], [0.12, 0.28], [0.28, 0.06], [0.72, 0.06], [0.88, 0.28], [0.88, 0.94]]],
  V: [[[0.08, 0.94], [0.5, 0.06], [0.92, 0.94]]],
  W: [[[0.06, 0.94], [0.26, 0.06], [0.5, 0.58], [0.74, 0.06], [0.94, 0.94]]],
  X: [[[0.1, 0.94], [0.9, 0.06]], [[0.9, 0.94], [0.1, 0.06]]],
  Y: [[[0.08, 0.94], [0.5, 0.52], [0.92, 0.94]], [[0.5, 0.52], [0.5, 0.06]]],
  Z: [[[0.1, 0.94], [0.9, 0.94], [0.1, 0.06], [0.9, 0.06]]],
};

function formatEquationNumber(value) {
  return String(Number(value.toFixed(3)));
}

function getAlphabetEquations(letter) {
  const toGraphPoint = ([x, y]) => ({ x: 2 * x - 1, y: 2 * y - 1 });
  const lineAsFunction = (start, end) => {
    let first = toGraphPoint(start);
    let last = toGraphPoint(end);
    if (Math.abs(last.x - first.x) < 0.012) {
      const center = (first.x + last.x) / 2;
      const lowX = Math.max(-0.99, center - 0.006);
      const highX = Math.min(0.99, center + 0.006);
      const lowY = Math.min(first.y, last.y);
      const highY = Math.max(first.y, last.y);
      first = { x: lowX, y: lowY };
      last = { x: highX, y: highY };
    }
    if (last.x < first.x) [first, last] = [last, first];
    const slope = (last.y - first.y) / (last.x - first.x);
    const intercept = first.y - slope * first.x;
    return `f(x)=(${formatEquationNumber(slope)})*x+(${formatEquationNumber(intercept)}); x=[${formatEquationNumber(first.x)}, ${formatEquationNumber(last.x)}]`;
  };
  if (letter === "O" || letter === "Q") {
    const circleRadiusSquared = formatEquationNumber(0.84 * 0.84);
    const circleRange = "x=[-0.84, 0.84]";
    const top = `f(x)=sqrt(${circleRadiusSquared}-x^2); ${circleRange}`;
    const bottom = `f(x)=-sqrt(${circleRadiusSquared}-x^2); ${circleRange}`;
    return letter === "O"
      ? [top, bottom]
      : [top, bottom, "f(x)=(-0.444444)*x+(-0.51); x=[0.45, 0.9]"];
  }
  return alphabetStrokePaths[letter].flatMap((path) => path.slice(1).map((point, index) => {
    return lineAsFunction(path[index], point);
  }));
}

function isAlphabetFunctionSet(expression) {
  return /^\s*f\(x\)\s*=/i.test(expression);
}

function parseAlphabetFunctions(expression) {
  if (!isAlphabetFunctionSet(expression)) return null;
  const equationPattern = /^f\(x\)\s*=\s*(.+?)\s*;\s*x\s*=\s*\[\s*(-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)\s*,\s*(-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)\s*\]$/i;
  return expression.split(/\r?\n/).filter((line) => line.trim()).map((line, index) => {
    const match = equationPattern.exec(line.trim());
    if (!match) throw new Error(`Equation ${index + 1} must use f(x)=...; x=[lower, upper].`);
    const lower = Number(match[2]);
    const upper = Number(match[3]);
    if (!Number.isFinite(lower) || !Number.isFinite(upper) || lower >= upper) {
      throw new Error(`Equation ${index + 1} must have increasing finite x limits.`);
    }
    return { fn: compileExpression(match[1]), lower, upper };
  });
}

function sampleAlphabetFunctions(functions) {
  return functions.map(({ fn, lower, upper }) => {
    const points = [];
    for (let index = 0; index <= 40; index++) {
      const x = lower + (upper - lower) * index / 40;
      const y = fn(x);
      if (!Number.isFinite(y)) throw new Error(`Alphabet f(x) is not finite at x=${x}.`);
      points.push({ x, y });
    }
    return points;
  });
}

function drawAlphabetFunctions2D(canvas, samples, lower, upper) {
  const bounds = canvas.getBoundingClientRect();
  const width = Math.max(320, Math.floor(bounds.width));
  const height = 340;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  canvas.style.height = `${height}px`;
  const context = canvas.getContext("2d");
  context.scale(ratio, ratio);
  context.clearRect(0, 0, width, height);
  const left = 54;
  const right = width - 18;
  const top = 18;
  const bottom = height - 44;
  const px = (x) => left + (x - lower) / (upper - lower) * (right - left);
  const py = (y) => bottom - (y + 1.1) / 2.2 * (bottom - top);
  context.strokeStyle = "rgba(180, 203, 218, .55)";
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(left, py(0));
  context.lineTo(right, py(0));
  if (lower <= 0 && upper >= 0) {
    context.moveTo(px(0), top);
    context.lineTo(px(0), bottom);
  }
  context.stroke();
  context.lineWidth = 4;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.strokeStyle = "#59dce3";
  samples.forEach((points) => {
    context.beginPath();
    points.forEach((point, index) => {
      if (index === 0) context.moveTo(px(point.x), py(point.y));
      else context.lineTo(px(point.x), py(point.y));
    });
    context.stroke();
  });
  context.fillStyle = "#9bb0c2";
  context.font = "12px Segoe UI, sans-serif";
  context.fillText("Alphabet strokes plotted as f(x) segments", 12, height - 14);
}

function drawAlphabetFunctions3D(canvas, samples, lower, upper) {
  const camera = getOrbitCamera(
    canvas,
    "_functionGraphCamera",
    () => drawAlphabetFunctions3D(canvas, samples, lower, upper),
  );
  const bounds = canvas.getBoundingClientRect();
  const width = Math.max(320, Math.floor(bounds.width));
  const height = 340;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  canvas.style.height = `${height}px`;
  const context = canvas.getContext("2d");
  context.scale(ratio, ratio);
  context.clearRect(0, 0, width, height);

  const frontDepth = 0.42;
  const backDepth = -0.42;
  const faces = [];
  const toWorld = (point, depth) => ({
    x: -1.4 + (point.x - lower) / (upper - lower) * 2.8,
    y: depth,
    z: point.y * 1.3,
  });
  const project = ({ x, y, z }) => {
    const rotatedX = x * Math.cos(camera.yaw) - z * Math.sin(camera.yaw);
    const rotatedZ = x * Math.sin(camera.yaw) + z * Math.cos(camera.yaw);
    const vertical = y * Math.cos(camera.pitch) - rotatedZ * Math.sin(camera.pitch);
    const depth = y * Math.sin(camera.pitch) + rotatedZ * Math.cos(camera.pitch);
    const scale = Math.min(width * 0.34, height * 0.34) * camera.zoom;
    return { x: width / 2 + rotatedX * scale, y: height * 0.52 - vertical * scale, depth };
  };
  samples.forEach((points) => {
    for (let index = 0; index < points.length - 1; index++) {
      const corners = [
        project(toWorld(points[index], frontDepth)),
        project(toWorld(points[index + 1], frontDepth)),
        project(toWorld(points[index + 1], backDepth)),
        project(toWorld(points[index], backDepth)),
      ];
      faces.push({
        points: corners,
        depth: corners.reduce((sum, point) => sum + point.depth, 0) / corners.length,
      });
    }
  });
  faces.sort((left, right) => left.depth - right.depth);
  const wireframe = document.querySelector("[data-function-wireframe]").checked;
  faces.forEach(({ points }) => {
    context.beginPath();
    context.moveTo(points[0].x, points[0].y);
    points.slice(1).forEach((point) => context.lineTo(point.x, point.y));
    context.closePath();
    context.fillStyle = "rgba(49, 174, 193, .72)";
    context.fill();
    if (wireframe) {
      context.strokeStyle = "rgba(156, 247, 241, .48)";
      context.lineWidth = 0.7;
      context.stroke();
    }
  });

  const drawAxis = (start, end, label, offsetX, offsetY) => {
    const first = project(start);
    const last = project(end);
    context.strokeStyle = "rgba(234, 246, 250, .72)";
    context.lineWidth = 1.2;
    context.beginPath();
    context.moveTo(first.x, first.y);
    context.lineTo(last.x, last.y);
    context.stroke();
    context.fillStyle = "#e3f3f5";
    context.font = "12px Segoe UI, sans-serif";
    context.fillText(label, last.x + offsetX, last.y + offsetY);
  };
  drawAxis({ x: -1.55, y: 0, z: 0 }, { x: 1.55, y: 0, z: 0 }, "x", 5, 4);
  drawAxis({ x: 0, y: -0.62, z: 0 }, { x: 0, y: 0.62, z: 0 }, "depth", 5, 4);
  drawAxis({ x: 0, y: 0, z: 1.4 }, { x: 0, y: 0, z: -1.4 }, "f(x)", 5, -4);

  [frontDepth, backDepth].forEach((depth, depthIndex) => {
    samples.forEach((points) => {
      context.beginPath();
      points.forEach((point, index) => {
        const projected = project(toWorld(point, depth));
        if (index === 0) context.moveTo(projected.x, projected.y);
        else context.lineTo(projected.x, projected.y);
      });
      context.strokeStyle = depthIndex === 0 ? "#f4ffff" : "#53cbd5";
      context.lineWidth = 3;
      context.lineCap = "round";
      context.lineJoin = "round";
      context.stroke();
    });
  });
  context.fillStyle = "#91a8ba";
  context.font = "12px Segoe UI, sans-serif";
  context.fillText("Extruded f(x) strokes · drag to rotate", 12, height - 12);
}

function readInputs() {
  const expression = document.getElementById("function-expression").value;
  const lower = Number(document.getElementById("lower-limit").value);
  const upper = Number(document.getElementById("upper-limit").value);
  const count = Number(document.getElementById("subintervals").value);
  if (!Number.isFinite(lower) || !Number.isFinite(upper) || lower === upper) {
    throw new Error("Integration limits must be distinct finite numbers.");
  }
  if (!Number.isInteger(count) || count < 1 || count > 1000) {
    throw new Error("Choose an integer from 1 to 1000 for the subinterval count.");
  }
  return { expression, lower, upper, count, method: document.getElementById("method-select").value };
}

function updateInputLabels(isAlphabetOutline) {
  document.querySelector("[data-integral-formula]").hidden = isAlphabetOutline;
  document.querySelector("[data-alphabet-formula]").hidden = !isAlphabetOutline;
  document.querySelector("[data-function-label]").textContent =
    isAlphabetOutline ? "Alphabet f(x) equations" : "Function f(x)";
  document.querySelector("[data-lower-label]").textContent =
    isAlphabetOutline ? "X-axis lower bound" : "Lower limit a";
  document.querySelector("[data-upper-label]").textContent =
    isAlphabetOutline ? "X-axis upper bound" : "Upper limit b";
  document.querySelector("[data-function-help]").textContent = isAlphabetOutline
    ? "Each f(x) equation draws one stroke on the x-axis over its own interval."
    : "Use x, pi, e, arithmetic, powers, trig and hyperbolic functions, sqrt, exp, log, log10, log2, floor and ceil. Use log(x, base) for another log base.";
  if (isAlphabetOutline) {
    const equationCount = document.getElementById("function-expression").value.split(/\r?\n/).filter(Boolean).length;
    document.getElementById("function-expression").rows = Math.min(8, Math.max(2, equationCount));
  } else {
    document.getElementById("function-expression").rows = 2;
  }
}

function refreshGraphs() {
  const graphCanvas = document.querySelector("[data-graph]");
  const functionCanvas = document.querySelector("[data-function-graph]");
  const graphStatus = document.querySelector("[data-graph-status]");
  const functionStatus = document.querySelector("[data-function-graph-status]");
  let inputs;
  let fn;
  try {
    inputs = readInputs();
    const alphabetEquationSet = isAlphabetFunctionSet(inputs.expression);
    updateInputLabels(alphabetEquationSet);
    document.querySelectorAll("[data-letter-preset]").forEach((preset) => {
      const selected = preset.dataset.expression === inputs.expression.trim();
      preset.classList.toggle("selected", selected);
      preset.setAttribute("aria-pressed", String(selected));
    });
    const alphabetFunctions = parseAlphabetFunctions(inputs.expression);
    if (alphabetFunctions) {
      const samples = sampleAlphabetFunctions(alphabetFunctions);
      drawAlphabetFunctions2D(graphCanvas, samples, inputs.lower, inputs.upper);
      graphStatus.textContent = `2D alphabet outline from ${samples.length} f(x) strokes on the x-axis.`;
      drawAlphabetFunctions3D(functionCanvas, samples, inputs.lower, inputs.upper);
      functionStatus.textContent = `Extruded 3D outline from ${samples.length} f(x) strokes; drag to rotate and scroll to zoom.`;
      document.querySelector("[data-revolution-preview]").open = false;
      return;
    }
    fn = compileExpression(inputs.expression);
  } catch (error) {
    clearCanvas(graphCanvas);
    clearCanvas(functionCanvas);
    graphStatus.textContent = error.message;
    functionStatus.textContent = error.message;
    refreshRevolvedSurface();
    return;
  }

  try {
    drawIntegralGraph(graphCanvas, fn, inputs.lower, inputs.upper, inputs.count, inputs.expression);
    graphStatus.textContent = isHeartExpression(inputs.expression)
      ? "The heart uses a closed parametric outline with a complete bottom point."
      : "The shaded region follows the sign of f(x); dots show the n+1 integration samples.";
  } catch (error) {
    clearCanvas(graphCanvas);
    graphStatus.textContent = error.message;
  }
  try {
    drawFunctionSurface(functionCanvas, fn, inputs.lower, inputs.upper, inputs.count, inputs.expression);
    functionStatus.textContent = isHeartExpression(inputs.expression)
      ? "Closed 3D heart outline shown; drag to rotate and scroll to zoom."
      : "The surface and n+1 sample points update with the equation, limits, and n.";
  } catch (error) {
    clearCanvas(functionCanvas);
    functionStatus.textContent = error.message;
  }
  refreshRevolvedSurface();
}

function refreshRevolvedSurface() {
  const preview = document.querySelector("[data-revolution-preview]");
  if (!preview.open) return;
  const canvas = document.querySelector("[data-solid-graph]");
  const status = document.querySelector("[data-surface-status]");
  try {
    const { expression, lower, upper } = readInputs();
    drawRevolvedSurface(canvas, compileExpression(expression), lower, upper);
    status.textContent = "f(x) is the radius of the surface; the axis of revolution is x.";
  } catch (error) {
    clearCanvas(canvas);
    status.textContent = error.message;
  }
}

document.querySelector("[data-function-wireframe]").addEventListener("change", refreshGraphs);
document.querySelector("[data-wireframe]").addEventListener("change", refreshRevolvedSurface);
document.querySelector("[data-revolution-preview]").addEventListener("toggle", () => {
  refreshRevolvedSurface();
});
document.querySelector("[data-reset-function-view]").addEventListener("click", () => {
  resetOrbitCamera(document.querySelector("[data-function-graph]"), "_functionGraphCamera");
});
document.querySelector("[data-reset-view]").addEventListener("click", () => {
  resetOrbitCamera(document.querySelector("[data-solid-graph]"), "_revolutionCamera");
});

document.querySelectorAll("[data-equation-example]").forEach((button) => {
  button.addEventListener("click", () => {
    document.getElementById("function-expression").value = button.dataset.expression;
    document.getElementById("lower-limit").value = button.dataset.lower;
    document.getElementById("upper-limit").value = button.dataset.upper;
    const showRevolution = button.dataset.revolution === "true";
    document.querySelector("[data-revolution-preview]").open = showRevolution;
    document.querySelectorAll("[data-equation-example]").forEach((example) => {
      example.classList.toggle("selected", example === button);
    });
    document.querySelectorAll("[data-letter-preset]").forEach((preset) => {
      preset.classList.remove("selected");
      preset.setAttribute("aria-pressed", "false");
    });
    handleInputChange();
    document.querySelector("#integration-form").requestSubmit();
    document.querySelector("#visualization").scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  });
});

const letterExampleList = document.querySelector("[data-letter-example-list]");
"ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach((letter) => {
  const equations = getAlphabetEquations(letter);
  const expression = equations.join("\n");
  const row = document.createElement("tr");
  const name = document.createElement("td");
  name.textContent = `Letter ${letter}`;

  const presetCell = document.createElement("td");
  const preset = document.createElement("button");
  preset.type = "button";
  preset.className = "equation-code";
  preset.dataset.letterPreset = letter;
  preset.dataset.expression = expression;
  preset.dataset.lower = "-1";
  preset.dataset.upper = "1";
  preset.setAttribute("aria-label", `Load f(x) stroke equations for letter ${letter}`);
  preset.setAttribute("aria-pressed", "false");
  preset.textContent = `${equations.length} f(x) strokes · show equation list`;
  presetCell.append(preset);
  const details = document.createElement("details");
  const summary = document.createElement("summary");
  summary.textContent = "Show f(x) equations";
  const equationList = document.createElement("pre");
  equationList.textContent = expression;
  details.append(summary, equationList);
  presetCell.append(details);

  const limits = document.createElement("td");
  limits.textContent = "-1 to 1";
  row.append(name, presetCell, limits);
  letterExampleList.append(row);
});
document.querySelectorAll("[data-letter-preset]").forEach((preset) => {
  preset.addEventListener("click", () => {
    document.getElementById("function-expression").value = preset.dataset.expression;
    document.getElementById("lower-limit").value = preset.dataset.lower;
    document.getElementById("upper-limit").value = preset.dataset.upper;
    document.querySelectorAll("[data-equation-example]").forEach((example) => {
      example.classList.remove("selected");
    });
    document.querySelector("[data-revolution-preview]").open = false;
    handleInputChange();
    document.querySelector("#visualization").scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  });
});

function handleInputChange() {
  document.querySelector("[data-results]").hidden = true;
  const status = document.querySelector("[data-calculation-status]");
  status.textContent = isAlphabetFunctionSet(document.getElementById("function-expression").value)
    ? "Alphabet outlines use multiple f(x) strokes and cannot be integrated as one function."
    : "Inputs changed; recalculate to update numerical results.";
  status.classList.remove("error");
  refreshGraphs();
}

document.getElementById("integration-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const status = document.querySelector("[data-calculation-status]");
  const panel = document.querySelector("[data-results]");
  const cards = document.querySelector("[data-result-cards]");
  const notes = document.querySelector("[data-method-notes]");
  cards.replaceChildren();
  notes.replaceChildren();
  try {
    const { expression, lower, upper, count, method } = readInputs();
    if (isAlphabetFunctionSet(expression)) {
      throw new Error("Alphabet outlines use multiple f(x) strokes and cannot be integrated as one function.");
    }
    const fn = compileExpression(expression);
    const keys = method === "compare" ? Object.keys(ruleDefinitions) : [method];
    const warnings = [];
    const results = [];
    keys.forEach((key) => {
      try { results.push(calculateRule(fn, lower, upper, count, key)); }
      catch (error) {
        if (method !== "compare") throw error;
        warnings.push(error.message);
      }
    });
    if (!results.length) throw new Error(warnings.join(" "));
    results.forEach((result) => addResultCard(cards, result));
    warnings.forEach((message) => {
      const note = document.createElement("p");
      note.className = "warning-note";
      note.textContent = message;
      notes.append(note);
    });
    panel.hidden = false;
    status.textContent = "Integral calculated. Values are numerical approximations.";
    refreshGraphs();
  } catch (error) {
    panel.hidden = true;
    status.textContent = error.message;
    status.classList.add("error");
  }
});

document.querySelectorAll("#function-expression, #lower-limit, #upper-limit, #subintervals")
  .forEach((input) => input.addEventListener("input", handleInputChange));
document.querySelector("#method-select").addEventListener("change", handleInputChange);
window.addEventListener("resize", refreshGraphs);
refreshGraphs();
