List<int> scores = [40, 95, 72];
scores.Add(88);
scores.Sort();
foreach (int score in scores) Console.Write(score + " ");
Console.WriteLine();

// LINQ asks questions about a list
Console.WriteLine($"Average: {scores.Average()}");
Console.WriteLine($"Over 50: {string.Join(", ", scores.Where(s => s > 50))}");
Console.WriteLine($"Doubled: {string.Join(", ", scores.Select(s => s * 2))}");

string[] animals = ["cat", "elephant", "dog", "mouse"];
foreach (string animal in animals.OrderBy(a => a.Length)) Console.WriteLine(animal);
