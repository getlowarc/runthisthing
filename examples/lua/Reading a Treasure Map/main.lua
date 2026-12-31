local row = 0
for line in io.lines("map.txt") do
  row = row + 1
  print(line)
  local column = line:find("X")
  if column then
    print("^ The treasure is in row " .. row .. ", spot " .. column)
  end
end

-- or all of it at once
local file = io.open("map.txt")
local all = file:read("a")
file:close()
print("The map has " .. select(2, all:gsub("~", "")) .. " bits of water")
