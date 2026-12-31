#include <iostream>
#include <stdexcept>
#include <string>

double divide(double a, double b) {
    if (b == 0) throw std::runtime_error("You can't divide by zero.");
    return a / b;
}

int main() {
    // what goes wrong in try ends up in catch, so the program keeps going
    for (std::string words : {"12", "banana", "0"}) {
        try {
            double answer = divide(100, std::stod(words));
            std::cout << "100 divided by " << words << " is " << answer << "\n";
        } catch (const std::invalid_argument &error) {
            std::cout << words << " isn't a number.\n";
        } catch (const std::runtime_error &error) {
            std::cout << error.what() << "\n";
        }
    }
}
