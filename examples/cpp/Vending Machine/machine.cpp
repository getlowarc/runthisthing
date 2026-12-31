#include "machine.h"

void Machine::put(int cents) {
    money += cents;
}

std::string Machine::buy(const std::string &snack, int price) {
    if (money < price) return "You need " + std::to_string(price - money) + " more cents for " + snack + ".";
    money -= price;
    return "Here's your " + snack + ". You have " + std::to_string(money) + " cents left.";
}
