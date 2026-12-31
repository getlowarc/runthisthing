from datetime import date, datetime, timedelta

today = date.today()
new_year = date(today.year + 1, 1, 1)

print("Today is", today.strftime("%A, %B %d"))
print("It's", datetime.now().strftime("%H:%M"), "where you are")
print("Days until New Year:", (new_year - today).days)
print("A hundred days from now is", today + timedelta(days=100))
