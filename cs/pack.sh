# Makes sandbox/cs.zip. Run it after changing anything in here: bash cs/pack.sh
# It needs the .NET 10 SDK, Python, and this unpacked in cs/runtime: https://www.nuget.org/packages/Microsoft.NETCore.App.Runtime.Mono.browser-wasm/10.0.16
# cs.txt is LICENSE.TXT and THIRD-PARTY-NOTICES.TXT from there
set -e
cd "$(dirname "$0")"
dotnet build -c Release -v q --nologo
python -I - "${NUGET_PACKAGES:-$HOME/.nuget/packages}" <<'P'
import os, sys, zipfile
R = "runtime/runtimes/browser-wasm"
files = [f"{R}/native/{n}" for n in ("dotnet.js", "dotnet.runtime.js", "dotnet.native.js", "dotnet.native.wasm", "icudt_EFIGS.dat", "System.Private.CoreLib.dll")]
files += [f"{R}/lib/net10.0/{n}" for n in sorted(os.listdir(f"{R}/lib/net10.0")) if n.endswith(".dll") and not n.startswith("Microsoft.VisualBasic")]
files += ["bin/Release/net10.0/Runner.dll"] + [f"{sys.argv[1]}/{p}/4.14.0/lib/net9.0/{n}" for p, n in (("microsoft.codeanalysis.csharp", "Microsoft.CodeAnalysis.CSharp.dll"), ("microsoft.codeanalysis.common", "Microsoft.CodeAnalysis.dll"))]
with zipfile.ZipFile("../sandbox/cs.zip", "w") as z:
    for f in files: z.writestr(zipfile.ZipInfo(os.path.basename(f), (2026, 1, 1, 0, 0, 0)), open(f, "rb").read(), zipfile.ZIP_DEFLATED, 9)
P
