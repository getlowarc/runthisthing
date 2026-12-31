import random
from collections import Counter

rolls = Counter()
for i in range(1000):
    rolls[random.randint(1, 6) + random.randint(1, 6)] += 1

for total in range(2, 13):
    print(f"{total:2}", "#" * (rolls[total] // 5), rolls[total])

print("Lucky color:", random.choice(["red", "blue", "green"]))
