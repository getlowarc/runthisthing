// Guess the number in the console
int secret = Random.Shared.Next(1, 21); // 1 to 20
int tries = 0;

while (true)
{
    Console.Write("Guess, 1 to 20: ");
    if (!int.TryParse(Console.ReadLine(), out int guess))
    {
        Console.WriteLine("That isn't a number.");
        continue; // back to the top
    }
    tries++;

    if (guess < secret) Console.WriteLine("Higher");
    else if (guess > secret) Console.WriteLine("Lower");
    else break;
}

Console.WriteLine($"You got it in {tries}!");
