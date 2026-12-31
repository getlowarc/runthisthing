string[] kinds = ["hearts", "spades", "clubs", "diamonds"];
var deck = new List<string>();
foreach (string kind in kinds)
{
    for (int i = 1; i <= 13; i++) deck.Add($"{i} of {kind}");
}

string[] cards = deck.ToArray();
Random.Shared.Shuffle(cards);
Console.WriteLine("Your cards:");
foreach (string card in cards.Take(5)) Console.WriteLine("  " + card);

Console.WriteLine($"Coin: {(Random.Shared.Next(2) == 0 ? "heads" : "tails")}");
Console.WriteLine($"From 0 to 1: {Random.Shared.NextDouble():0.000}");
