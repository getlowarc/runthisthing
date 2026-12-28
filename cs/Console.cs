// The real one can't read, clear or use colors in a browser, so programs get this one
using System.Text;
using RunThisThing;

namespace System;

public static class Console
{
    class Writer(int to) : TextWriter
    {
        public override Encoding Encoding => Encoding.UTF8;
        public override void Write(char c) => Page.Write(to, c.ToString());
        public override void Write(string text) { if (!string.IsNullOrEmpty(text)) Page.Write(to, text); }
        public override void Write(char[] all, int at, int size) => Write(new string(all, at, size));
        public override void Write(ReadOnlySpan<char> text) => Write(new string(text));
        public override void WriteLine(string text) => Page.Write(to, text + "\n");
    }

    class Reader : TextReader
    {
        string rest = "";
        public override string ReadLine()
        {
            if (rest == "") { Page.Ask(); return Page.Answer(); }
            var line = rest.TrimEnd('\n');
            rest = "";
            return line;
        }
        public override int Peek() { if (rest == "") { Page.Ask(); rest = Page.Answer() + "\n"; } return rest[0]; }
        public override int Read() { var c = Peek(); rest = rest[1..]; return c; }
    }

    public static TextWriter Out { get; private set; } = new Writer(1);
    public static TextWriter Error { get; private set; } = new Writer(2);
    public static TextReader In { get; private set; } = new Reader();
    public static void SetOut(TextWriter to) => Out = to;
    public static void SetError(TextWriter to) => Error = to;
    public static void SetIn(TextReader from) => In = from;

    public static string ReadLine() => In.ReadLine();
    public static int Read() => In.Read();
    public static ConsoleKeyInfo ReadKey(bool hide = false)
    {
        var c = (In.ReadLine() + "\r")[0];
        var key = c == '\r' ? ConsoleKey.Enter : char.IsAsciiLetterOrDigit(c) ? (ConsoleKey)char.ToUpperInvariant(c) : c == ' ' ? ConsoleKey.Spacebar : 0;
        return new(c, key, char.IsUpper(c), false, false);
    }
    public static bool KeyAvailable => false;
    public static void Clear() => Page.Clear();

    // nothing here looks different, but programs that use these still run
    public static ConsoleColor ForegroundColor { get; set; } = ConsoleColor.Gray;
    public static ConsoleColor BackgroundColor { get; set; }
    public static void ResetColor() => (ForegroundColor, BackgroundColor) = (ConsoleColor.Gray, ConsoleColor.Black);
    public static string Title { get; set; } = "";
    public static bool CursorVisible { get; set; } = true;
    public static int CursorLeft { get; set; }
    public static int CursorTop { get; set; }
    public static int CursorSize { get; set; } = 25;
    public static int WindowWidth { get; set; } = 80;
    public static int WindowHeight { get; set; } = 25;
    public static int BufferWidth { get; set; } = 80;
    public static int BufferHeight { get; set; } = 25;
    public static Encoding OutputEncoding { get; set; } = Encoding.UTF8;
    public static Encoding InputEncoding { get; set; } = Encoding.UTF8;
    public static bool IsInputRedirected => false;
    public static bool IsOutputRedirected => false;
    public static bool IsErrorRedirected => false;
    public static bool TreatControlCAsInput { get; set; }
    public static event ConsoleCancelEventHandler CancelKeyPress { add { } remove { } }
    public static void SetCursorPosition(int left, int top) => (CursorLeft, CursorTop) = (left, top);
    public static (int Left, int Top) GetCursorPosition() => (CursorLeft, CursorTop);
    public static void SetWindowSize(int width, int height) => (WindowWidth, WindowHeight) = (width, height);
    public static void SetBufferSize(int width, int height) => (BufferWidth, BufferHeight) = (width, height);
    public static void Beep() { }
    public static void Beep(int frequency, int duration) { }

    public static void Write(bool value) => Out.Write(value);
    public static void Write(char value) => Out.Write(value);
    public static void Write(char[] value) => Out.Write(value);
    public static void Write(char[] value, int at, int size) => Out.Write(value, at, size);
    public static void Write(decimal value) => Out.Write(value);
    public static void Write(double value) => Out.Write(value);
    public static void Write(float value) => Out.Write(value);
    public static void Write(int value) => Out.Write(value);
    public static void Write(uint value) => Out.Write(value);
    public static void Write(long value) => Out.Write(value);
    public static void Write(ulong value) => Out.Write(value);
    public static void Write(object value) => Out.Write(value);
    public static void Write(string value) => Out.Write(value);
    public static void Write(ReadOnlySpan<char> value) => Out.Write(value);
    public static void Write(string format, object a) => Out.Write(format, a);
    public static void Write(string format, object a, object b) => Out.Write(format, a, b);
    public static void Write(string format, object a, object b, object c) => Out.Write(format, a, b, c);
    public static void Write(string format, params object[] all) => Out.Write(format, all);
    public static void Write(string format, params ReadOnlySpan<object> all) => Out.Write(format, all);
    public static void WriteLine() => Out.WriteLine("");
    public static void WriteLine(bool value) => Out.WriteLine(value ? "True" : "False");
    public static void WriteLine(char value) => Out.WriteLine(value.ToString());
    public static void WriteLine(char[] value) => Out.WriteLine(new string(value));
    public static void WriteLine(char[] value, int at, int size) => Out.WriteLine(new string(value, at, size));
    public static void WriteLine(decimal value) => Out.WriteLine(value.ToString());
    public static void WriteLine(double value) => Out.WriteLine(value.ToString());
    public static void WriteLine(float value) => Out.WriteLine(value.ToString());
    public static void WriteLine(int value) => Out.WriteLine(value.ToString());
    public static void WriteLine(uint value) => Out.WriteLine(value.ToString());
    public static void WriteLine(long value) => Out.WriteLine(value.ToString());
    public static void WriteLine(ulong value) => Out.WriteLine(value.ToString());
    public static void WriteLine(object value) => Out.WriteLine(value?.ToString() ?? "");
    public static void WriteLine(string value) => Out.WriteLine(value);
    public static void WriteLine(ReadOnlySpan<char> value) => Out.WriteLine(new string(value));
    public static void WriteLine(string format, object a) => Out.WriteLine(string.Format(format, a));
    public static void WriteLine(string format, object a, object b) => Out.WriteLine(string.Format(format, a, b));
    public static void WriteLine(string format, object a, object b, object c) => Out.WriteLine(string.Format(format, a, b, c));
    public static void WriteLine(string format, params object[] all) => Out.WriteLine(string.Format(format, all));
    public static void WriteLine(string format, params ReadOnlySpan<object> all) => Out.WriteLine(string.Format(format, all));
}
