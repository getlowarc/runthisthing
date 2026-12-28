// Builds .cpp programs with Clang, which is https://github.com/BertalanD/browsercc. c.js does the rest, so this gives back the same things xcc does.
// It's a worker that c.js stops once it's done. Clang takes a lot of memory, and browsers are slow to clean that up
const clangFrom = "https://cdn.jsdelivr.net/npm/browsercc@0.1.1/dist/";

// goes in the main file, before its own code. The library was built without exceptions, so it calls __libcpp_verbose_abort where it would throw one
const cppHelp = (folder, sleeps) => `#include <stdio.h>
#include <unistd.h>
extern "C" {
__attribute__((constructor(101))) static void __place() { chdir(${JSON.stringify(folder)}); }
__attribute__((export_name("__flush"))) void __flush() { fflush(stdout); }
}
${sleeps ? `#include <chrono>
namespace std::this_thread {
template <class R, class P> void sleep_for(const chrono::duration<R, P> &time) { if (time.count() > 0) usleep(chrono::duration_cast<chrono::microseconds>(time).count()); }
template <class C, class D> void sleep_until(const chrono::time_point<C, D> &time) { sleep_for(time - C::now()); }
}
` : ""}`;
const stopHelp = `#include <stdarg.h>
#include <stdio.h>
#include <string.h>
#ifdef __cpp_exceptions
#include <cxxabi.h>
#include <new>
#include <stdexcept>
#include <typeinfo>
#include <stdlib.h>
#endif
static char lost[1000];
void stop(const char *, ...) __asm__("_ZNSt3__222__libcpp_verbose_abortEPKcz");
void stop(const char *format, ...) {
    char all[900];
    va_list list;
    va_start(list, format);
    vsnprintf(all, sizeof all, format, list);
    char *end = strstr(all, " was thrown in"), *what = strstr(all, "with message \\"");
    if (end && what) { *end = 0; what += 14; what[strlen(what) - 1] = 0; }
#ifdef __cpp_exceptions
    if (end) {
        if (!strcmp(all, "bad_alloc")) throw std::bad_alloc();
        if (!strcmp(all, "invalid_argument")) throw std::invalid_argument(what ? what : "");
        if (!strcmp(all, "out_of_range")) throw std::out_of_range(what ? what : "");
        if (!strcmp(all, "length_error")) throw std::length_error(what ? what : "");
        throw std::runtime_error(what ? what : all);
    }
#endif
    snprintf(lost, sizeof lost, end ? what ? "Nothing caught the %s: %s" : "Nothing caught the %s" : "%s", all, what);
    __builtin_trap();
}

#ifdef __cpp_exceptions
// the part of the library that's missing without exceptions. Everything about how they look in memory comes from the C++ ABI and LLVM's libc++abi
struct alignas(16) Thrown { const std::type_info *type; void *(*destroy)(void *); void *at; int handlers; Thrown *next; };
struct Type : std::type_info { virtual void a() const; virtual void b() const; virtual bool can_catch(const Type *, void *&) const = 0; };
static Thrown *caught, *last;
extern "C" {
thread_local struct { unsigned spot; const unsigned char *table; int pick; } __wasm_lpad_context;
void *__cxa_allocate_exception(size_t size) noexcept { return (Thrown *)calloc(1, sizeof(Thrown) + size) + 1; }
void __cxa_free_exception(void *at) noexcept { free((Thrown *)at - 1); }
void __cxa_throw(void *at, std::type_info *type, void *(*destroy)(void *)) {
    last = (Thrown *)at - 1;
    last->type = type; last->destroy = destroy; last->at = at;
    __builtin_wasm_throw(0, last);
}
void *__cxa_get_exception_ptr(void *e) noexcept { return ((Thrown *)e)->at; }
void *__cxa_begin_catch(void *e) noexcept {
    Thrown *t = (Thrown *)e;
    t->handlers = (t->handlers < 0 ? -t->handlers : t->handlers) + 1;
    if (caught != t) { t->next = caught; caught = t; }
    return t->at;
}
void __cxa_end_catch() {
    Thrown *t = caught;
    if (!t) return;
    if (t->handlers < 0) { if (!++t->handlers) caught = t->next; } // thrown again, so it's still needed
    else if (!--t->handlers) { caught = t->next; if (t->destroy) t->destroy(t + 1); free(t); }
}
void __cxa_rethrow() {
    if (!caught) std::terminate();
    caught->handlers = -caught->handlers;
    __builtin_wasm_throw(0, last = caught);
}
int __gxx_personality_wasm0(...) { return 0; }

static unsigned number(const unsigned char *&p) { unsigned n = 0, by = 0; do n |= (*p & 127u) << by, by += 7; while (*p++ & 128); return n; }
static int whole(const unsigned char *&p) { unsigned n = 0, by = 0; unsigned char b; do b = *p++, n |= (b & 127u) << by, by += 7; while (b & 128); return b & 64 && by < 32 ? n | ~0u << by : n; }
// finds which catch gets it
int _Unwind_CallPersonality(void *e) {
    Thrown *t = (Thrown *)e;
    const unsigned char *p = __wasm_lpad_context.table;
    __wasm_lpad_context.pick = 0;
    if (!p) return 0;
    if (*p++ != 255) number(p);
    const Type **types = nullptr;
    if (*p++ != 255) { unsigned n = number(p); types = (const Type **)(p + n); }
    p++;
    unsigned size = number(p);
    const unsigned char *actions = p + size;
    for (unsigned i = __wasm_lpad_context.spot; ; i--) {
        if (p >= actions) return 0;
        number(p);
        unsigned action = number(p);
        if (i) continue;
        if (!action) return 0;
        for (const unsigned char *a = actions + action - 1;;) {
            int pick = whole(a);
            if (pick > 0) {
                const Type *type = types[-pick];
                void *at = t + 1;
                if (!type || type->can_catch((const Type *)t->type, at)) { t->at = at; __wasm_lpad_context.pick = pick; return 0; }
            }
            const unsigned char *from = a;
            int next = whole(a);
            if (!next) return 0;
            a = from + next;
        }
    }
}
}
#endif

/** Why it stopped. thrown is 1 for an exception that made it all the way out */
extern "C" __attribute__((export_name("__lost"))) const char *__lost(int thrown) {
#ifdef __cpp_exceptions
    if (thrown && last) {
        char *name = abi::__cxa_demangle(last->type->name(), nullptr, nullptr, nullptr);
        void *at = last + 1;
        const char *what = ((const Type *)&typeid(std::exception))->can_catch((const Type *)last->type, at) ? ((std::exception *)at)->what() : last->type == &typeid(const char *) ? *(const char **)at : nullptr;
        snprintf(lost, sizeof lost, what ? "Nothing caught the %s: %s" : "Nothing caught the %s", name ? name : last->type->name(), what);
    }
#endif
    return lost;
}
`;

// what it built before, so only code that changed gets built again. The oldest ones go first
const kept = async (what, make) => {
  let box, key;
  try {
    const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([clangFrom, stopHelp, what])));
    key = "/" + [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, "0")).join("");
    box = await caches.open("built");
    const found = await box.match(key);
    if (found) return { code: 0, told: decodeURIComponent(found.headers.get("told")), out: new Uint8Array(await found.arrayBuffer()) };
  } catch { box = undefined; } // some browsers and settings don't allow it
  const done = await make();
  if (box && !done.code) try {
    await box.put(key, new Response(done.out, { headers: { told: encodeURIComponent(done.told) } }));
    for (const old of (await box.keys()).slice(0, -30)) await box.delete(old);
  } catch {}
  return done;
};

let loading;
const ready = () => loading ??= (async () => {
  const get = async file => { const r = await fetch(clangFrom + file); if (!r.ok) throw Error(file + " " + r.status); return r; };
  const bytes = async file => new Uint8Array(await (await get(file)).arrayBuffer());
  const [{ Clang, LLD, tarContents }, clang, lld, tar, pch] = await Promise.all([
    import(clangFrom + "index.js"), WebAssembly.compileStreaming(get("clang.wasm")), WebAssembly.compileStreaming(get("lld.wasm")), bytes("sysroot.tar"), bytes("stdc++.h.pch"),
  ]);
  const all = [...tarContents(tar), { name: "stdc++.h.pch", content: pch }].filter(file => !file.name.endsWith("/")), isLib = ({ name }) => /\.[ao]$/.test(name);
  const parts = { clang: [Clang, clang, all.filter(file => !isLib(file))], lld: [LLD, lld, all.filter(isLib)] };

  // neither one can run twice, so they start over every time
  return async (which, args, files) => {
    const [make, wasm, own] = parts[which];
    let told = "";
    const tell = text => { told += text + "\n"; };
    const tool = await make({ thisProgram: which === "lld" ? "wasm-ld" : which, print: tell, printErr: tell, instantiateWasm: (imports, done) => { WebAssembly.instantiate(wasm, imports).then(made => done(made, wasm)); return {}; } });
    const save = (path, data) => { tool.FS.mkdirTree(path.replace(/\/[^/]*$/, "") || "/"); tool.FS.writeFile(path, data); };
    for (const { name, content } of own) save("/" + name, content);
    for (const [path, data] of files) save(path, data);
    const code = tool.callMain(args);
    return { code, told, out: code ? undefined : tool.FS.readFile("/out") };
  };

})();
const run = async (...all) => (await ready())(...all);

/** files has everything the sources can include */
const build = async ({ files, sources, main, folder }) => {
    // the header that's ready to go has no exceptions, and building without it takes a lot longer
    const texts = [...files].map(([path, data]) => [path, new TextDecoder().decode(data)]), uses = what => texts.some(([path, text]) => path.startsWith("/program/") && what.test(text));
    const throws = uses(/\b(try|throw|catch)\b/), sleeps = uses(/\bthis_thread\b/);
    // one source doesn't care about the others, unless something includes them
    const mixed = uses(/#\s*include\s*["<][^">]*\.(c|cpp|cc)[">]/i);
    const objects = [];
    let told = "", code = 0;
    for (const path of ["/stop.cpp", ...sources]) {
      const c = /\.c$/i.test(path), own = path === "/stop.cpp", more = path === main ? [["/help.h", cppHelp(folder, sleeps)]] : own ? [[path, stopHelp]] : [], quick = !c && !throws;
      const args = ["-cc1", ...quick ? ["-include-pch", "/stdc++.h.pch"] : [], ...path === main ? ["-include", "/help.h"] : [], ...throws && !c ? ["-fcxx-exceptions", "-fexceptions", "-exception-model=wasm", "-target-feature", "+exception-handling", "-mllvm", "-wasm-enable-eh"] : [],
        "-triple", "wasm32-unknown-wasi", "-emit-obj", "-disable-free", "-clear-ast-before-backend", "-mrelocation-model", "static", "-mframe-pointer=none", "-ffp-contract=on", "-mconstructor-aliases", "-target-cpu", "generic", "-fvisibility=hidden",
        "-resource-dir", "lib/clang/20", ...["/include/wasm32-wasi/c++/v1", "/include/c++/v1", "lib/clang/20/include", "/include/wasm32-wasi", "/include"].slice(c ? 2 : 0).flatMap(place => ["-internal-isystem", place]), ...own ? [] : ["-I" + folder],
        "-O2", ...c ? ["-std=c17"] : ["-std=c++20", "-fdeprecated-macro"], "-ferror-limit", "19", "-fgnuc-version=4.2.1", "-fno-implicit-modules", "-fskip-odr-check-in-gmf", "-vectorize-loops", "-vectorize-slp", "-fno-caret-diagnostics",
        "-o", "/out", "-x", c ? "c" : "c++", path];
      const needs = own ? [] : path.startsWith("/lib/") ? texts.filter(([other]) => !other.startsWith("/program/")) : texts.filter(([other]) => mixed || other === path || !sources.includes(other));
      const done = await kept([args, needs, sleeps], () => run("clang", args, [...own ? [] : files, ...more]));
      told += done.told;
      code ||= done.code;
      objects.push([`/${objects.length}.o`, done.out]);
    }
    let out;
    if (!code && !objects.some(([, data]) => /__(original_main|main_argc_argv|main_void)/.test(new TextDecoder("latin1").decode(data)))) { code = 1; told += "Unresolved: main\n"; }
    if (!code) {
      const libs = "/lib/wasm32-wasi/", done = await run("lld", ["-m", "wasm32", "-s", "-z", "stack-size=1048576", "--stack-first", "-L" + libs, libs + "crt1-command.o", ...objects.map(([path]) => path), "-lc++", "-lc++abi", "-lc", "/lib/clang/20/lib/wasm32-unknown-wasi/libclang_rt.builtins.a", "-o", "/out"], objects);
      ({ code, out } = done);
      told += done.told;
    }
    // the way xcc says them
    told = told.replace(/^(\/.+?):(\d+):\d+: (?:(warning: )|(?:fatal )?error: )(.+?)(?: \[-W.+\])?$/gm, (_, path, line, warning = "", text) => `${path}(${line}): ${warning}${text}`)
      .replace(/^.*wasm-ld: error: .*?undefined symbol: /gm, "Unresolved: ").replace(/^.*wasm-ld: error: duplicate symbol: /gm, "duplicate symbol: ");
    return { code, told, out };
};

onmessage = async ({ data }) => {
  const all = [...data.files].map(([path, bytes]) => [path, new TextDecoder().decode(bytes)]);
  try { postMessage(await kept([data.sources, data.main, all], () => build(data))); }
  catch (e) {
    console.error(e);
    postMessage(await ready().then(() => ({ code: 1, told: "" }), e => ({ lost: String(e) })));
  }
  ready().catch(() => {}); // c.js stops this if it doesn't need more
};
