#include <algorithm>
#include <iostream>
#include <vector>

void show(const std::vector<int> &scores) {
    for (int score : scores) std::cout << score << " ";
    std::cout << "\n";
}

int main() {
    std::vector<int> scores = {40, 95, 72, 15};
    show(scores);

    scores.push_back(88); // adds one to the end
    std::sort(scores.begin(), scores.end());
    show(scores);

    std::sort(scores.rbegin(), scores.rend()); // biggest first
    show(scores);

    std::cout << "Best: " << scores.front() << ", worst: " << scores.back() << "\n";
}
