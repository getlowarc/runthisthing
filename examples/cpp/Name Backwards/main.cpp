#include <iostream>
#include <string>

int main() {
    std::string name;
    std::cout << "What's your whole name? ";
    std::getline(std::cin, name); // a whole line, spaces too

    int times;
    std::cout << "How many times should I say it? ";
    std::cin >> times; // a number

    std::string backwards(name.rbegin(), name.rend());
    for (int i = 0; i < times; i++) std::cout << backwards << "\n";
    std::cout << "That's " << name.size() << " letters each time.\n";
}
