Console.WriteLine("Boiling an egg...");
for (int i = 3; i > 0; i--)
{
    Console.WriteLine(i);
    await Task.Delay(700); // other tasks can keep going
}

// two at the same time
async Task Cook(string food, int time)
{
    await Task.Delay(time);
    Console.WriteLine($"{food} is done");
}
await Task.WhenAll(Cook("Toast", 900), Cook("Egg", 400));

Thread.Sleep(500); // everything stops for this one
Console.WriteLine("Breakfast!");
