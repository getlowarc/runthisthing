# A dataclass is a quick way to make something that holds things
import json
from dataclasses import dataclass


@dataclass
class Card:
    name: str
    power: int


cards = [Card(**card) for card in json.load(open("cards.json"))]
for card in cards:
    print(card)

best = max(cards, key=lambda card: card.power)
print("The best one is", best.name)
print(json.dumps({"best": best.name, "power": best.power}))
