-- show comes from index.html, and print goes to the console
local animals = { "ant", "bear", "cat", "dog" }

for i, animal in ipairs(animals) do
  show(i .. ". " .. animal .. " has " .. #animal .. " letters")
end

print("Lua is done")
