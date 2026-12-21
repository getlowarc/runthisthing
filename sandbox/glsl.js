// Runs .glsl programs, which are WebGL 2 fragment shaders. The page comes from glslPage in spy.js

const glslStart = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform vec2 size;
uniform float time;
uniform int frame;
uniform vec3 mouse;
out vec4 color;
int _turns = 0;
bool _more() { return ++_turns <= 20000; }
`;

// A loop that never ends can crash the whole page, so each pixel only gets so many turns.
// Ones that just count up stay how they are, since graphics cards are faster with those
const limitLoops = code => {
  const plain = code.replace(/\/\/.*|\/\*[^]*?\*\//g, found => found.replace(/./g, " "));
  const counts = /^\s*(?:int\s+)?(\w+)\s*=\s*\w+\s*;\s*\1\s*<=?\s*(?:[a-zA-Z_]\w*|\d{1,5})\s*;\s*(?:\1\s*\+\+|\+\+\s*\1)\s*$/;
  let out = "", at = 0;
  for (const { 0: found, 1: type, index } of plain.matchAll(/\b(for|while)\s*\(/g)) {
    const start = index + found.length, ends = [];
    let end = start;
    for (let deep = 1; end < plain.length; end++) {
      if (plain[end] === "(") deep++;
      else if (plain[end] === ")" && !--deep) break;
      else if (plain[end] === ";") ends.push(end);
    }
    const [from, to] = type === "for" ? [ends[0] + 1, ends[1]] : [start, end], test = plain.slice(from, to);
    if (end === plain.length || ends.length !== (type === "for" ? 2 : 0) || counts.test(plain.slice(start, end)) || /^\s*\w+\s+\w+\s*=/.test(test)) continue;
    out += code.slice(at, from) + (test.trim() ? `_more() && (${code.slice(from, to).replace(/\/\/.*/g, "")})` : "_more()");
    at = to;
  }
  return out + code.slice(at);
};

/** What the graphics card gets. Ours has to go first, so the file's own #version turns into an empty line */
const fullGlsl = code => glslStart + limitLoops(code).replace(/^([ \t]*)#[ \t]*version\b.*/m, "$1");

/** The mistakes in a log, with lines that match the file */
const glslErrors = log => {
  const before = glslStart.split("\n").length - 1;
  const all = [...log.matchAll(/^ERROR: (?:-?\d+:(-?\d+): )?(?:'(.*?)' : )?(.*)$/gm)].map(([, line, word, text]) => ({ ...line > 0 && { line: Math.max(1, line - before) }, message: word ? `${word}: ${text.trim()}` : text.trim() }));
  return all.length ? all.slice(0, 20) : [{ message: log.replace(/\0/g, "").trim() || "This shader didn't work." }];
};

const runGlsl = async (main, list) => {
  const canvas = document.querySelector("canvas"), page = location.href.split(/[?#]/)[0];
  const fail = (message, lineno) => dispatchEvent(new ErrorEvent("error", { message, filename: lineno && (location.protocol === "blob:" ? main : page), lineno }));
  // it keeps the last frame so there's something to take a picture of
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, preserveDrawingBuffer: true });
  if (!gl) return fail("Couldn't start WebGL 2. It might be turned off in this browser.");

  let next, off;
  canvas.addEventListener("webglcontextlost", () => {
    cancelAnimationFrame(next);
    if (!off) fail("The graphics card stopped this shader, probably because it was too much work. Press Restart to try again.");
    off = true;
  });
  addEventListener("pagehide", () => { off = true; gl.getExtension("WEBGL_lose_context")?.loseContext(); });

  // big ones take a while to get ready. This way the page doesn't freeze
  const wait = gl.getExtension("KHR_parallel_shader_compile"), program = gl.createProgram();
  const add = (type, code) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    return shader;
  };
  add(gl.VERTEX_SHADER, "#version 300 es\nvoid main() { gl_Position = vec4(gl_VertexID == 1 ? 3 : -1, gl_VertexID == 2 ? 3 : -1, 0, 1); }"); // one triangle that covers everything
  const shader = add(gl.FRAGMENT_SHADER, fullGlsl(new Map(list).get(main)));
  gl.linkProgram(program);
  while (wait && !off && !gl.getProgramParameter(program, wait.COMPLETION_STATUS_KHR)) await new Promise(done => setTimeout(done, 20));
  if (off) return;
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (gl.isContextLost()) return;
    const log = gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? gl.getProgramInfoLog(program) : gl.getShaderInfoLog(shader);
    for (const { message, line } of glslErrors(log ?? "")) fail(message, line);
    return;
  }

  const mouse = [0, 0, 0], move = e => {
    [mouse[0], mouse[1]] = [e.offsetX, canvas.height - e.offsetY];
    mouse[2] = +(e.buttons > 0);
  };
  canvas.style.touchAction = "none";
  for (const type of ["pointermove", "pointerdown", "pointerup", "pointercancel"]) canvas.addEventListener(type, move);

  gl.useProgram(program);
  const [size, time, frame, mouseAt] = ["size", "time", "frame", "mouse"].map(name => gl.getUniformLocation(program, name));
  gl.uniform2f(size, canvas.width, canvas.height);
  const start = performance.now();
  let count = 0;
  const draw = () => {
    next = requestAnimationFrame(draw);
    gl.uniform1f(time, (performance.now() - start) / 1000);
    gl.uniform1i(frame, count++);
    gl.uniform3fv(mouseAt, mouse);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  draw();
};
