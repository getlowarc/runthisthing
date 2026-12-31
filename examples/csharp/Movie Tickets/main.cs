Console.Write("What's your name? ");
string name = Console.ReadLine();

Console.Write("How many tickets? ");
int tickets = int.Parse(Console.ReadLine()); // it comes in as words, so this makes it a number

double cost = tickets * 8.5;
Console.WriteLine($"{name}, that's {tickets} for ${cost:0.00}.");
if (tickets >= 5) Console.WriteLine("Free popcorn!");
