// A regex is a pattern to look for
using System.Text.RegularExpressions;

string[] passwords = ["cat", "purple7", "BigCastle42"];

foreach (string password in passwords)
{
    bool isLong = password.Length >= 8;
    bool hasNumber = Regex.IsMatch(password, @"\d");
    bool hasCapital = Regex.IsMatch(password, "[A-Z]");
    Console.WriteLine($"{password}: {(isLong && hasNumber && hasCapital ? "good" : "not yet")}");
}

Console.WriteLine(Regex.Replace("Call 555-0123 now", @"\d", "#"));
