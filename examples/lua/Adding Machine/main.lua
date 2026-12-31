-- io.read waits for you to type in the console
io.write("What's your name? ")
local name = io.read()

io.write("Pick a number: ")
local a = io.read("n") -- "n" gives you a number
io.write("And another: ")
local b = io.read("n")

print("OK " .. name .. ", " .. a .. " + " .. b .. " is " .. a + b)
for i = 1, 3 do
  print(a .. " x " .. i .. " is " .. a * i)
end
