var piggy = new Bank("Piggy", 20);
piggy.Add(15);
piggy.Take(50);
piggy.Take(10);

// classes go after everything else
class Bank(string name, int money)
{
    public void Add(int more)
    {
        money += more;
        Console.WriteLine($"{name} has ${money}");
    }

    public void Take(int some)
    {
        if (some > money) Console.WriteLine($"{name} only has ${money}, not ${some}");
        else Add(-some);
    }
}
