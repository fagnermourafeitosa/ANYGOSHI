-- Moves or deletes an event in the Mac's Calendar and prints the calendar's name.
-- Arguments: mode ("change" or "remove"), title, the event's current start
-- (year, month, day, hour, minute; all empty when unknown), the new start
-- (year, month, day, hour, minute; empty to remove) and the new length in minutes.
-- The event is found by title among the writable calendars: on the day of its
-- current start when known, otherwise the next one from now on, within 90 days.
on makeDate(y, mo, d, h, mi)
	set theDate to current date
	set day of theDate to 1
	set year of theDate to y as integer
	set month of theDate to mo as integer
	set day of theDate to d as integer
	set hours of theDate to h as integer
	set minutes of theDate to mi as integer
	set seconds of theDate to 0
	return theDate
end makeDate

on run argv
	set mode to item 1 of argv
	set theTitle to item 2 of argv
	if item 3 of argv is "" then
		set fromDate to current date
		set toDate to fromDate + 90 * days
	else
		set fromDate to my makeDate(item 3 of argv, item 4 of argv, item 5 of argv, 0, 0)
		set toDate to fromDate + 1 * days
	end if
	tell application "Calendar"
		set found to missing value
		set foundCalendar to missing value
		repeat with candidate in calendars
			if writable of candidate then
				set matches to (every event of candidate whose summary contains theTitle and start date ≥ fromDate and start date < toDate)
				repeat with anEvent in matches
					if found is missing value or start date of anEvent < start date of found then
						set found to contents of anEvent
						set foundCalendar to candidate
					end if
				end repeat
			end if
		end repeat
		if found is missing value then error "Evento não encontrado: " & theTitle
		set calendarName to name of foundCalendar
		if mode is "remove" then
			delete found
		else
			set oldLength to (end date of found) - (start date of found)
			set newStart to my makeDate(item 8 of argv, item 9 of argv, item 10 of argv, item 11 of argv, item 12 of argv)
			set newLength to (item 13 of argv) as integer
			if newLength > 0 then set oldLength to newLength * 60
			-- Calendar refuses a start after the end, so moving later sets the end first.
			if newStart > (start date of found) then
				set end date of found to newStart + oldLength
				set start date of found to newStart
			else
				set start date of found to newStart
				set end date of found to newStart + oldLength
			end if
		end if
		return calendarName
	end tell
end run
