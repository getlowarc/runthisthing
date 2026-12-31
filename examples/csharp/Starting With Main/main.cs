// The program starts at Main, wherever it is
class Program
{
    static void Main()
    {
        for (int i = 1; i <= 5; i++) Stack(i);
        Console.WriteLine("A tree");
    }

    static void Stack(int row)
    {
        Console.WriteLine(new string(' ', 5 - row) + new string('*', row * 2 - 1));
    }
}
