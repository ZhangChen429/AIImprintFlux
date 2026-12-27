package frontend

import "embed"

//go:embed frontend/account/* frontend/dist
var Assets embed.FS
