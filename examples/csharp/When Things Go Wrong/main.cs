string[] answers = ["12", "abc", "0"];

foreach (string answer in answers)
{
    // what goes wrong in try ends up in catch, so the program keeps going
    try
    {
        int people = int.Parse(answer);
        Console.WriteLine($"{answer}: everyone gets {24 / people} cookies");
    }
    catch (FormatException)
    {
        Console.WriteLine($"{answer}: that isn't a number");
    }
    catch (DivideByZeroException)
    {
        Console.WriteLine($"{answer}: there's nobody to eat them");
    }
}
