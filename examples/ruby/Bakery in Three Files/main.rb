require_relative "oven"
require_relative "food/bread"

bread = Bread.new("sourdough")
puts bread.name
puts bake(bread)
