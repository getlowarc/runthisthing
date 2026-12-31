# re finds patterns. \d+ is one or more numbers, and \w+ is a whole word
import re

words = "Order 66 has 3 pizzas and 12 cookies"

print(re.findall(r"\d+", words))
print(re.findall(r"\d+ \w+", words))
print(re.sub(r"\d+", "#", words))

order = re.search(r"Order (\d+)", words)
print("The order number is", order.group(1))
