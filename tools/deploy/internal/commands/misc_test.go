package commands

import "testing"

// A pending step that still builds the department or office pages from their tables must stop the update before the
// migration that drops those tables, or the server would lose those pages' people, photos and files.
func TestCheckSeedRefusesTheMovedParts(t *testing.T) {
	for _, args := range [][]string{
		{"departments"},
		{"departments", "--replace", "ee"},
		{"pages", "offices"},
		{"pages", "--replace", "offices", "library"},
	} {
		if checkSeed(args) == nil {
			t.Errorf("checkSeed(%q) accepted a command that's gone", args)
		}
	}
	for _, args := range [][]string{{"pages"}, {"pages", "--replace", "library", "phonebook"}, {"pages", "calendar"}, {"feed", "--refresh"}} {
		if err := checkSeed(args); err != nil {
			t.Errorf("checkSeed(%q) = %v", args, err)
		}
	}
}
