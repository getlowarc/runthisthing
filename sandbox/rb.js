// Runs .rb programs with ruby.wasm, which is real Ruby made for browsers. The page comes from rbPage in spy.js

// What runs before the program. It puts a check in every loop and block so the page never freezes
const rbBefore = String.raw`
require "js"
require "stringio"
require "fileutils"

module Rtt
  PAGE, HOME, MAIN = JS.global[:rubyPage], "/program/", JS.global[:rubyMain].to_s
  TREE = RubyVM::AbstractSyntaxTree
  @count, @every, @began, @checked = 0, 1, 0, 0

  class Out < StringIO
    def initialize(kind) = (super(); @kind, @held = kind, +"")
    def tty? = true
    alias isatty tty?
    def write(*all)
      @held << all.join.dup.force_encoding("UTF-8")
      lines = @held.slice!(/\A.*\n/m)
      PAGE.call(:say, @kind, lines.chomp.scrub) if lines
      all.sum { it.to_s.bytesize }
    end
    def take = @held.slice!(0..).scrub
    def finish = @held.empty? ? nil : write("\n")
  end

  class In < StringIO
    def gets(*, chomp: false, **)
      Rtt.pause("gets") do
        line = PAGE.call(:ask, $stdout.is_a?(Out) ? $stdout.take : "").await.to_s
        chomp ? line : line + "\n"
      end
    end
    alias readline gets
    def each_line(**o) = loop { yield gets(**o) }
    def tty? = true
  end

  class << self
    def now = Process.clock_gettime(Process::CLOCK_MONOTONIC)

    def pause(name)
      value = yield
      @began = @checked = now
      value
    rescue FiberError
      raise "#{name} doesn't work here."
    end

    # looking at the clock is slow, so quick loops only do it once in a while
    def turn
      @count += 1
      return if @count < @every
      time = now
      @every = time - @checked < 0.002 ? [@every * 2, 1000].min : [@every / 4, 1].max
      @count, @checked = 0, time
      return if time - @began < 0.012
      begin
        PAGE.call(:turn).await
        @began = @checked = now
      rescue FiberError
        raise Interrupt, "This loop ran for too long." if time - @began > 5
      end
    end

    def build(path)
      code = File.read(path, encoding: "UTF-8")
      begin
        RubyVM::InstructionSequence.compile(watch(code), path, path)
      rescue SyntaxError
        RubyVM::InstructionSequence.compile(code, path, path)
      end
    end

    # all of it stays on the same lines, so errors point at the right one
    def watch(code)
      starts, spots = [0], []
      code.each_line { starts << starts.last + it.bytesize }
      place = ->(line, column) { starts[line - 1] + column }
      left = [TREE.parse(code)]
      while (node = left.pop)
        case node.type
        when :WHILE, :UNTIL
          if (test = node.children[0])
            spots << [place.(test.first_lineno, test.first_column), "(::Rtt.turn;"] << [place.(test.last_lineno, test.last_column), ")"]
          end
        when :ITER, :FOR
          body = node.children[1]&.children&.last
          # a for loop's body starts with setting its variable
          body = body.children.find { |n| n.is_a?(TREE::Node) && place.(n.first_lineno, n.first_column) >= place.(node.children[0].last_lineno, node.children[0].last_column) } if body && node.type == :FOR && body.type == :BLOCK
          spots << [place.(body.first_lineno, body.first_column), "::Rtt.turn;"] if body.is_a?(TREE::Node) && body.type != :BEGIN && !(node.type == :FOR && body.type == :LASGN)
        end
        left.concat(node.children.grep(TREE::Node))
      end
      out = code.b
      spots.uniq.sort_by(&:first).reverse_each { |at, text| out.insert(at, text) }
      out.force_encoding("UTF-8")
    end

    def start
      path = HOME + MAIN
      Dir.chdir(File.dirname(path))
      $0 = path
      $LOAD_PATH.unshift(File.dirname(path))
      rest = File.read(path, encoding: "UTF-8")[/^__END__\r?\n(.*)/m, 1]
      Object.const_set(:DATA, StringIO.new(rest)) if rest
      @began = @checked = now
      load path
    rescue SystemExit
    rescue Exception => e
      report(e)
    ensure
      $stdout.finish if $stdout.is_a?(Out)
      $stderr.finish if $stderr.is_a?(Out)
    end

    def report(e)
      text = e.message.gsub(/\e\[[\d;]*m/, "")
      if e.is_a?(SyntaxError)
        file, line = text.match(/\A#{HOME}(.+?):(\d+)/)&.captures
        text = text[/\^+ (.+)/, 1] || text.lines.first.chomp
      else
        at = e.backtrace_locations&.find { it.path.start_with?(HOME) }
        file, line = at.path.delete_prefix(HOME), at.lineno if at
        text += " (#{e.class})" unless e.is_a?(Interrupt)
      end
      $stdout.finish if $stdout.is_a?(Out)
      PAGE.call(:fail, text, file.to_s, line.to_i)
    end
  end
end

class RubyVM::InstructionSequence
  def self.load_iseq(path) = path.start_with?(Rtt::HOME) ? Rtt.build(path) : nil
end

module Kernel
  def gets(...) = $stdin.gets(...)
  def sleep(time = nil)
    return Rtt.pause("sleep") { Rtt::PAGE.call(:wait, (time * 1000).to_f).await; time.round } if time
    raise ArgumentError, "sleep needs a number here."
  end
  alias rtt_loop loop
  def loop = block_given? ? rtt_loop { Rtt.turn; yield } : enum_for(:loop) # an empty one has nowhere to put the check
  private :gets, :sleep, :loop, :rtt_loop
end

$VERBOSE = nil
STDOUT = $stdout = Rtt::Out.new("log")
STDERR = $stderr = Rtt::Out.new("warn")
STDIN = $stdin = Rtt::In.new
$VERBOSE = false
`;

const runRb = async (main, list) => {
  const page = location.href.split(/[?#]/)[0], base = page.slice(0, page.length - main.split("/").map(encodeURIComponent).join("/").length);
  const address = file => location.protocol === "blob:" ? file : base + file.split("/").map(encodeURIComponent).join("/");
  const note = document.body.appendChild(document.createElement("p"));
  note.textContent = "Loading Ruby";

  // the console only keeps 200 lines, so a program that prints nonstop doesn't send them all
  let lines = [], timer;
  const flush = () => {
    clearTimeout(timer);
    timer = 0;
    for (const [type, text] of lines.splice(0)) console[type](text);
  };

  const turns = new MessageChannel(), waiting = [], asked = [];
  turns.port1.onmessage = () => waiting.shift()();
  addEventListener("message", e => { if (e.source === parent && e.data?.type === "answer") asked.shift()?.(String(e.data.text)); });
  window.rubyMain = main;
  window.rubyPage = {
    say(type, text) {
      for (const line of String(text).split("\n")) lines.push([String(type), line]);
      if (lines.length > 200) lines = lines.slice(-200);
      timer ||= setTimeout(flush, 100);
    },
    ask: text => new Promise(done => { flush(); asked.push(done); parent.postMessage({ type: "ask", text: String(text) }, "*"); }),
    turn: () => new Promise(done => { waiting.push(done); turns.port2.postMessage(0); }),
    wait: time => new Promise(done => setTimeout(done, Number(time))),
    fail(message, file, lineno) { flush(); dispatchEvent(new ErrorEvent("error", { message: String(message), filename: String(file) && address(String(file)), lineno: Number(lineno) })); },
  };

  let ruby;
  try {
    const wasm = await WebAssembly.compileStreaming(fetch("https://cdn.jsdelivr.net/npm/@ruby/4.0-wasm-wasi@2.10.1/dist/ruby+stdlib.wasm"));
    ruby = (await window["ruby-wasm-wasi"].DefaultRubyVM(wasm)).vm;
    ruby.eval(rbBefore);
    const save = ruby.eval(`->(path, text) { path = Rtt::HOME + path.to_s; FileUtils.mkdir_p(File.dirname(path)); File.write(path, text.to_s) }`);
    for (const [path, text] of list) save.call("call", ruby.wrap(path), ruby.wrap(text));
  } catch (e) {
    note.textContent = "Couldn't load Ruby. Check your internet, then try again.";
    return void (window["ruby-wasm-wasi"] && console.error(e));
  }
  delete window.rubyPage;
  delete window.rubyMain;

  // a program that doesn't put anything on the page gets the console instead of an empty window
  const look = () => parent.postMessage({ type: "text", on: window.onlyText = !document.body.childElementCount }, "*");
  new MutationObserver(look).observe(document.body, { childList: true });
  note.remove();
  try { await ruby.evalAsync("Rtt.start"); } catch (e) { flush(); console.error(e); }
};
