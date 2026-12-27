//go:build vscodedebug

package main

// Browsers share cookies across ports. Keep the debug session separate.
const addr = "127.0.0.1:8093"
const cookieName = "pb8093_session"
