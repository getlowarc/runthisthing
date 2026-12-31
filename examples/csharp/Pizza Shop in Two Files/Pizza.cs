class Pizza(string size)
{
    readonly List<string> toppings = ["cheese"];

    public void Add(string topping) => toppings.Add(topping);

    // what it looks like when you print it
    public override string ToString() => $"A {size} pizza with {string.Join(" and ", toppings)}";
}
