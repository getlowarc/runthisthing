#include <format>
#include <iostream>
#include <map>
#include <set>
#include <string>

int main() {
    // a map goes from one thing to another
    std::map<std::string, double> prices = {{"apple", 0.5}, {"melon", 3.25}, {"grapes", 2}};
    prices["kiwi"] = 0.75;
    for (const auto &[fruit, price] : prices) std::cout << std::format("{:8} ${:.2f}\n", fruit, price);

    // a set only keeps one of each
    std::set<std::string> basket;
    for (std::string fruit : {"apple", "kiwi", "apple", "melon", "kiwi"}) basket.insert(fruit);

    double total = 0;
    for (const std::string &fruit : basket) total += prices[fruit];
    std::cout << std::format("{} different ones, ${:.2f} for one of each\n", basket.size(), total);
}
