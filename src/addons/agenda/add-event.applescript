-- Adds an event to the Mac's Calendar and prints the calendar's name.
-- Arguments: title, year, month, day, hour, minute, minutes long, notes, calendar name ("" = first writable).
on run argv
	set theTitle to item 1 of argv
	set theNotes to item 8 of argv
	set calendarName to item 9 of argv
	set startDate to current date
	set day of startDate to 1
	set year of startDate to (item 2 of argv) as integer
	set month of startDate to (item 3 of argv) as integer
	set day of startDate to (item 4 of argv) as integer
	set hours of startDate to (item 5 of argv) as integer
	set minutes of startDate to (item 6 of argv) as integer
	set seconds of startDate to 0
	set endDate to startDate + ((item 7 of argv) as integer) * 60
	tell application "Calendar"
		if calendarName is "" then
			set target to missing value
			repeat with candidate in calendars
				if writable of candidate then
					set target to candidate
					exit repeat
				end if
			end repeat
			if target is missing value then error "Nenhum calendário editável."
		else
			set target to calendar calendarName
		end if
		tell target to make new event at end of events with properties {summary:theTitle, start date:startDate, end date:endDate, description:theNotes}
		return name of target
	end tell
end run
