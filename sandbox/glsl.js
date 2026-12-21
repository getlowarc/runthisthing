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

const noComments = code => code.replace(/\/\/.*|\/\*[^]*?\*\//g, found => found.replace(/./g, " "));

// A loop that never ends can crash the whole page, so each pixel only gets so many turns.
// Ones that just count up stay how they are, since graphics cards are faster with those
const limitLoops = code => {
  const plain = noComments(code);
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

/**
 * Puts together what the graphics card gets for the main file and every file it reads. A file comes after the ones it reads.
 * #line tells the graphics card which file each part came from, by its place in the list
 */
const gatherGlsl = (main, list) => {
  const files = new Map(list), order = [], problems = [], started = new Set();
  const find = (to, from) => {
    const parts = from.split("/").slice(0, -1);
    for (const part of to.split("/")) part === ".." ? parts.pop() : part !== "." && parts.push(part);
    return files.has(parts.join("/")) ? parts.join("/") : undefined;
  };
  const start = path => {
    if (started.has(path)) return;
    started.add(path);
    const reads = new Map(), used = new Set();
    const put = file => {
      used.add(file);
      const code = limitLoops(files.get(file)).replace(/^([ \t]*)#[ \t]*version\b.*/m, "$1"), plain = noComments(code), number = list.findIndex(([p]) => p === file);
      for (const { 1: names, index } of plain.matchAll(/\buniform\s+(?:(?:low|medium|high)p\s+)?sampler2D\s+([^;]+);/g)) for (const name of names.split(",").map(n => /\w+/.exec(n)?.[0] ?? "")) {
        const to = find(name + ".glsl", file);
        if (to) reads.set(name, to);
        else problems.push({ file, line: plain.slice(0, index).split("\n").length, message: `There's no ${name}.glsl to read.` });
      }
      const lines = plain.split("\n");
      return `#line 1 ${number}\n` + code.split("\n").map((text, i) => {
        const include = /^\s*#\s*include\b\s*(?:"([^"]+)")?/.exec(lines[i]);
        if (!include) return text;
        const to = include[1] && find(include[1], file);
        if (!to) problems.push({ file, line: i + 1, message: include[1] ? `There's no ${include[1]} to include.` : "Write it like #include \"noise.glsl\"." });
        return !to || used.has(to) ? "" : `${put(to)}\n#line ${i + 2} ${number}`;
      }).join("\n");
    };
    const code = glslStart + put(path);
    for (const to of reads.values()) start(to);
    order.push({ path, code, reads });
  };
  start(main);
  return { order, problems };
};

/** The mistakes in a log, and where they are */
const glslErrors = (log, list) => {
  const all = [...log.matchAll(/^ERROR: (?:(-?\d+):(-?\d+): )?(?:'(.*?)' : )?(.*)$/gm)].map(([, file, line, word, text]) => ({ ...line > 0 && { file: list[file]?.[0], line: +line }, message: word ? `${word}: ${text.trim()}` : text.trim() }));
  return all.length ? all.slice(0, 20) : [{ message: log.replace(/\0/g, "").trim() || "This shader didn't work." }];
};

const runGlsl = async (main, list) => {
  const canvas = document.querySelector("canvas"), { width, height } = canvas, encode = path => path.split("/").map(encodeURIComponent).join("/");
  const page = location.href.split(/[?#]/)[0], home = page.slice(0, page.length - encode(main).length);
  const fail = ({ message, file, line }) => dispatchEvent(new ErrorEvent("error", { message, filename: file && (location.protocol === "blob:" ? file : home + encode(file)), lineno: line }));
  const { order, problems } = gatherGlsl(main, list);
  if (problems.length) return problems.forEach(fail);
  // it keeps the last frame so there's something to take a picture of
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, preserveDrawingBuffer: true });
  if (!gl) return fail({ message: "Couldn't start WebGL 2. It might be turned off in this browser." });

  let next, off;
  canvas.addEventListener("webglcontextlost", () => {
    cancelAnimationFrame(next);
    if (!off) fail({ message: "The graphics card stopped this shader, probably because it was too much work. Press Restart to try again." });
    off = true;
  });
  addEventListener("pagehide", () => { off = true; gl.getExtension("WEBGL_lose_context")?.loseContext(); });

  // big ones take a while to get ready. This way the page doesn't freeze
  const wait = gl.getExtension("KHR_parallel_shader_compile");
  const add = (program, type, code) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    return shader;
  };
  for (const pass of order) {
    pass.program = gl.createProgram();
    add(pass.program, gl.VERTEX_SHADER, "#version 300 es\nvoid main() { gl_Position = vec4(gl_VertexID == 1 ? 3 : -1, gl_VertexID == 2 ? 3 : -1, 0, 1); }"); // one triangle that covers everything
    pass.shader = add(pass.program, gl.FRAGMENT_SHADER, pass.code);
    gl.linkProgram(pass.program);
  }
  const errors = new Map();
  for (const { path, program, shader } of order) {
    while (wait && !off && !gl.getProgramParameter(program, wait.COMPLETION_STATUS_KHR)) await new Promise(done => setTimeout(done, 20));
    if (off || gl.isContextLost()) return;
    if (gl.getProgramParameter(program, gl.LINK_STATUS)) continue;
    const log = gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? gl.getProgramInfoLog(program) : gl.getShaderInfoLog(shader);
    for (const e of glslErrors(log ?? "", list)) {
      if (!e.file && order.length > 1) e.message = `${path}: ${e.message}`;
      errors.set(JSON.stringify(e), e); // two files can include the same mistake
    }
  }
  if (errors.size) return errors.forEach(fail);

  const mouse = [0, 0, 0], move = e => {
    [mouse[0], mouse[1]] = [e.offsetX, height - e.offsetY];
    mouse[2] = +(e.buttons > 0);
  };
  canvas.style.touchAction = "none";
  for (const type of ["pointermove", "pointerdown", "pointerup", "pointercancel"]) canvas.addEventListener(type, move);

  // Files that get read draw on two pictures and swap them, so they can read their own last frame.
  // Where the browser can, the colors in them aren't stuck between 0 and 1
  const format = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float") ? gl.RGBA16F : gl.RGBA8;
  const picture = () => {
    const texture = gl.createTexture(), buffer = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, width, height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    for (const name of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return { texture, buffer };
  };
  for (const pass of order) {
    gl.useProgram(pass.program);
    pass.at = Object.fromEntries(["size", "time", "frame", "mouse"].map(name => [name, gl.getUniformLocation(pass.program, name)]));
    gl.uniform2f(pass.at.size, width, height);
    [...pass.reads.keys()].forEach((name, i) => gl.uniform1i(gl.getUniformLocation(pass.program, name), i));
    pass.from = [...pass.reads.values()].map(path => order.find(p => p.path === path));
    if (order.some(p => [...p.reads.values()].includes(pass.path))) pass.pictures = [picture(), picture()]; // the newest one is first
  }
  const start = performance.now();
  let count = 0;
  const draw = () => {
    next = requestAnimationFrame(draw);
    const seconds = (performance.now() - start) / 1000;
    for (const { program, at, from, pictures } of order) {
      gl.useProgram(program);
      gl.uniform1f(at.time, seconds);
      gl.uniform1i(at.frame, count);
      gl.uniform3fv(at.mouse, mouse);
      from.forEach((pass, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, pass.pictures[0].texture);
      });
      gl.bindFramebuffer(gl.FRAMEBUFFER, pictures?.[1].buffer ?? null);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      pictures?.reverse();
    }
    // the main file is last, and if something reads it, it isn't on the canvas yet
    const { pictures } = order.at(-1);
    if (pictures) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, pictures[0].buffer);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    }
    count++;
  };
  draw();
};
