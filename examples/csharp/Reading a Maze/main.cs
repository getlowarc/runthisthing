int row = 0, walls = 0;

foreach (string line in File.ReadLines("maze.txt"))
{
    row++;
    Console.WriteLine(line);
    walls += line.Count(letter => letter == '#');
    int at = line.IndexOf('E');
    if (at >= 0) Console.WriteLine($"^ The exit is in row {row}, spot {at + 1}");
}

Console.WriteLine($"The maze has {walls} bits of wall.");
