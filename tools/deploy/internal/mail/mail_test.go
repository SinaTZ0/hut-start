package mail

import (
	"path/filepath"
	"slices"
	"testing"

	"deploy/internal/envfile"
	"deploy/internal/settings"
)

// A mail password may hold anything; .env and Compose may not. Saved and read back, it's the same, and nothing saved
// trips the tool's own check of stack settings.
func TestSettingsRoundTripThroughEnv(t *testing.T) {
	env := filepath.Join(t.TempDir(), ".env")
	cfg := Config{
		Host: "mail.example.com", Port: 587, Security: "starttls", User: "alerts@example.com",
		Password: `p$a#s 's"w\o` + "`rd", From: "alerts@example.com", To: []string{"a@example.com", "b@example.com"},
	}
	for key, value := range cfg.Values() {
		if err := envfile.Set(env, key, value); err != nil {
			t.Fatal(err)
		}
		if problems := (settings.Checker{}).Validate(key, value, true); len(problems) > 0 {
			t.Errorf("%s is refused by the settings check: %v", key, problems)
		}
	}
	got, ok := FromEnv(env)
	if !ok {
		t.Fatal("FromEnv found no settings")
	}
	if got.Password != cfg.Password || got.User != cfg.User || got.Port != cfg.Port || !slices.Equal(got.To, cfg.To) {
		t.Errorf("read back %+v, want %+v", got, cfg)
	}
}
