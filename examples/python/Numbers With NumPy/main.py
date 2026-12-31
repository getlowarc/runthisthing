# The first time, numpy takes a moment to download
import numpy as np

heights = np.array([48, 52, 61, 57, 50])
print("In inches:", heights)
print("In centimeters:", heights * 2.54)  # does all of them at once
print("Average:", heights.mean())
print("Over 50:", heights[heights > 50])

table = np.arange(1, 6).reshape(5, 1) * np.arange(1, 6)
print(table)
