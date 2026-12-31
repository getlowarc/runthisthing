require "json"
require "set"
require "time"

# a set only keeps one of each
toppings = Set["cheese", "olives", "cheese", "peppers"]
puts "Toppings: #{toppings.to_a.join(", ")}"

lunch = Time.parse("2027-01-15 12:30")
puts "Lunch is on a #{lunch.strftime("%A at %I:%M %p")}"

menu = JSON.parse(File.read("menu.json"))
menu.each { |food| puts "#{food["name"]} is $#{food["price"]}" }
puts JSON.generate({ total: menu.sum { |food| food["price"] } })
