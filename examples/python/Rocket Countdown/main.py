import time

for number in range(5, 0, -1):
    print(number)
    time.sleep(1)  # waits a second

print("Liftoff!")
for i in range(8):
    print(" " * i + "^")
    time.sleep(0.2)
