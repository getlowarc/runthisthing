// Compiles someone's C# and runs it, all in the browser. cs.js has the other half
using System.Diagnostics;
using System.Reflection;
using System.Reflection.Metadata;
using System.Reflection.Metadata.Ecma335;
using System.Runtime.InteropServices.JavaScript;
using System.Text;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.Text;

namespace RunThisThing;

static partial class Page
{
    [JSImport("globalThis.csWrite")] internal static partial void Write(int to, string text);
    [JSImport("globalThis.csAsk")] static partial void AskFor();
    static readonly Microsoft.Win32.SafeHandles.SafeFileHandle Spot = File.OpenHandle("/asking", FileMode.Create, FileAccess.Write);
    // cs.js holds this until someone answers
    internal static void Ask() { AskFor(); RandomAccess.FlushToDisk(Spot); }
    [JSImport("globalThis.csAnswer")] internal static partial string Answer();
    [JSImport("globalThis.csClear")] internal static partial void Clear();
    [JSImport("globalThis.csWarn")] internal static partial void Warn(string message, string path, int line);
    [JSImport("globalThis.csFail")] internal static partial void Fail(string message, string path, int line);
    [JSImport("globalThis.csReady")] internal static partial void Ready();
    [JSImport("globalThis.csDone")] internal static partial void Done();
}

// There's only one thread, so waiting for a task has to mean doing it right then
class OneThread : TaskScheduler
{
    protected override void QueueTask(Task task) => ThreadPool.UnsafeQueueUserWorkItem(_ => TryExecuteTask(task), null);
    protected override bool TryExecuteTaskInline(Task task, bool queued) => TryExecuteTask(task);
    protected override IEnumerable<Task> GetScheduledTasks() => [];
    [System.Runtime.CompilerServices.UnsafeAccessor(System.Runtime.CompilerServices.UnsafeAccessorKind.StaticField, Name = "s_defaultTaskScheduler")]
    static extern ref TaskScheduler Usual(TaskScheduler of);
    public static void Use() => Usual(null) = new OneThread();
}

public static partial class Runner
{
    const string Home = "/program/";
    const string Usings = "global using System; global using System.Collections.Generic; global using System.IO; global using System.Linq; global using System.Net.Http; global using System.Threading; global using System.Threading.Tasks;";

    static unsafe MetadataReference Look(string name)
    {
        if (!Assembly.Load(name).TryGetRawMetadata(out var at, out var size)) throw new Exception("no " + name);
        if (name == "System.Console")
        {
            // hides the real one, so there's only one Console to find
            var copy = (byte*)System.Runtime.InteropServices.NativeMemory.Alloc((nuint)size);
            Buffer.MemoryCopy(at, copy, size, size);
            var reader = new MetadataReader(copy, size);
            foreach (var type in reader.TypeDefinitions)
                if (reader.GetString(reader.GetTypeDefinition(type).Name) == "Console")
                    copy[reader.GetTableMetadataOffset(TableIndex.TypeDef) + reader.GetTableRowSize(TableIndex.TypeDef) * (MetadataTokens.GetRowNumber(type) - 1)] &= 0xF8;
            at = copy;
        }
        return AssemblyMetadata.Create(ModuleMetadata.CreateFromMetadata((IntPtr)at, size)).GetReference();
    }

    /// <summary>names is every library, all is path, text, path, text. The main file comes first</summary>
    [JSExport]
    public static void Start(string[] names, string[] all) => _ = Run(names, all);

    static async Task Run(string[] names, string[] all)
    {
        using MemoryStream code = new(), lines = new();
        try
        {
            OneThread.Use();
            var trees = new List<SyntaxTree> { CSharpSyntaxTree.ParseText(Usings) };
            for (var i = 0; i < all.Length; i += 2)
            {
                Directory.CreateDirectory(Path.GetDirectoryName(Home + all[i]));
                File.WriteAllText(Home + all[i], all[i + 1]);
                if (all[i].EndsWith(".cs", StringComparison.OrdinalIgnoreCase)) trees.Add(CSharpSyntaxTree.ParseText(SourceText.From(all[i + 1], Encoding.UTF8), new(LanguageVersion.Latest), all[i]));
            }
            Directory.SetCurrentDirectory(Path.GetDirectoryName(Home + all[0]));

            // it only builds on one thread, there's no other. Debug keeps the lines right
            var options = new CSharpCompilationOptions(OutputKind.ConsoleApplication, optimizationLevel: OptimizationLevel.Debug, allowUnsafe: true, concurrentBuild: false,
                specificDiagnosticOptions: new Dictionary<string, ReportDiagnostic> { ["CS8632"] = ReportDiagnostic.Suppress, ["CS1701"] = ReportDiagnostic.Suppress, ["CS1702"] = ReportDiagnostic.Suppress });
            var made = CSharpCompilation.Create("Program", trees, names.Select(Look), options);
            var result = made.Emit(code, lines, options: new(debugInformationFormat: Microsoft.CodeAnalysis.Emit.DebugInformationFormat.PortablePdb));

            Page.Ready();

            var told = new HashSet<(string, int, bool)>(); // one mistake can make a few on the same line
            foreach (var d in result.Diagnostics.Where(d => d.Severity >= DiagnosticSeverity.Warning).OrderBy(d => d.Location.SourceSpan.Start))
            {
                var bad = d.Severity == DiagnosticSeverity.Error;
                if (!bad && !result.Success) continue;
                var at = d.Location.GetLineSpan();
                var line = at.IsValid ? at.StartLinePosition.Line + 1 : 0;
                if (told.Count > 20 || line > 0 && !told.Add((at.Path, line, bad))) continue;
                if (bad) Page.Fail(d.GetMessage(), at.Path ?? "", line);
                else Page.Warn(d.GetMessage(), at.Path ?? "", line);
            }
            if (!result.Success) return;

            var start = Assembly.Load(code.ToArray(), lines.ToArray()).EntryPoint;
            // the one C# makes around an async Main waits for it, and that never ends with only one thread
            if (start.Name == "<Main>") start = start.DeclaringType.GetMethods(BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic).First(m => m.Name is "Main" or "<Main>$" && typeof(Task).IsAssignableFrom(m.ReturnType));
            if (start.Invoke(null, BindingFlags.DoNotWrapExceptions, null, start.GetParameters().Length > 0 ? [Array.Empty<string>()] : [], null) is Task task) await task;
        }
        catch (Exception e)
        {
            var (path, line) = Spot(e, lines);
            Page.Fail(e is PlatformNotSupportedException && e.Message.Contains("monitors") ? "This can't wait here, there's only one thread. Use await." : $"{e.GetType().Name}: {e.Message}", path, line);
        }
        finally { Page.Done(); }
    }

    // the closest line of theirs. .NET's own way to find it doesn't work in a browser
    static (string, int) Spot(Exception e, MemoryStream lines)
    {
        if (lines.Length == 0) return ("", 0);
        lines.Position = 0;
        using var from = MetadataReaderProvider.FromPortablePdbStream(lines, MetadataStreamOptions.LeaveOpen);
        var reader = from.GetMetadataReader();
        foreach (var frame in new StackTrace(e).GetFrames())
        {
            if (frame.GetMethod() is not { } method || method.Module.Assembly.GetName().Name != "Program") continue;
            var points = reader.GetMethodDebugInformation(MetadataTokens.MethodDefinitionHandle(method.MetadataToken & 0xFFFFFF)).GetSequencePoints().Where(p => !p.IsHidden).ToList();
            if (points.Count == 0) continue;
            var point = points.LastOrDefault(p => p.Offset <= frame.GetILOffset(), points[0]);
            return (reader.GetString(reader.GetDocument(point.Document).Name), point.StartLine);
        }
        return ("", 0);
    }
}
