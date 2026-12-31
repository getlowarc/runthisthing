local Guest = {}
Guest.__index = Guest

function Guest.new(name)
  return setmetatable({ name = name }, Guest)
end

function Guest:dance()
  print(self.name .. " is dancing")
end

return Guest
