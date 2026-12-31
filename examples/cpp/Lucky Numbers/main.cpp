#include <algorithm>
#include <iostream>
#include <random>
#include <vector>

int main() {
    std::mt19937 random(std::random_device{}()); // where the random numbers come from

    std::uniform_int_distribution<int> dice(1, 6); // whole numbers
    std::cout << "Dice: " << dice(random) << " and " << dice(random) << "\n";

    std::uniform_real_distribution<double> part(0, 1); // anything between
    std::cout << "From 0 to 1: " << part(random) << "\n";

    std::vector<int> numbers;
    for (int i = 1; i <= 40; i++) numbers.push_back(i);
    std::shuffle(numbers.begin(), numbers.end(), random);
    std::cout << "Your lucky numbers:";
    for (int i = 0; i < 5; i++) std::cout << " " << numbers[i];
    std::cout << "\n";
}
