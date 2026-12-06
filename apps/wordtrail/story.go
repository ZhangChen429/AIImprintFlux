package main

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"slices"
	"strings"
)

type vocabulary struct {
	Word    string `json:"word"`
	Meaning string `json:"meaning"`
}
type story struct {
	ID          string       `json:"id"`
	Title       string       `json:"title"`
	Passage     string       `json:"passage"`
	Translation string       `json:"translation"`
	Caption     string       `json:"caption"`
	Clues       []string     `json:"clues"`
	Vocabulary  []vocabulary `json:"vocabulary"`
	Level       string       `json:"level"`
	Reviews     int          `json:"reviews"`
}

var demo = story{
	ID: "harbor", Title: "The Little Harbor", Level: "A2",
	Passage:     "Mia arrived at the harbor just before sunset. She took a moment to wander along the water and watch the fishing boats. One boat had a bright blue sail that made it look like a bird.\n\nAn old fisherman gave her a small shell. “Keep it as a reminder of today,” he said. Mia put it in her pocket. The harbor grew quiet, and for the first time all week, she felt calm.",
	Translation: "米娅在日落前来到了港口。她沿着水边漫步，看着一艘艘渔船。有一艘船挂着亮蓝色的帆，看起来像一只鸟。\n\n一位老渔夫送给她一枚小贝壳。“留着它，纪念今天吧。”他说。米娅把贝壳放进口袋。港口渐渐安静下来，这是她这一周第一次感到平静。",
	Caption:     "日落时的港口，蓝帆与一枚小贝壳",
	Clues:       []string{"⛵", "🌅", "🐚"},
	Vocabulary:  []vocabulary{{"harbor", "港口"}, {"wander", "漫步"}, {"reminder", "提醒物；纪念物"}, {"calm", "平静的"}},
}

func splitWords(raw string) []string {
	var words []string
	for _, item := range strings.FieldsFunc(strings.ToLower(raw), func(r rune) bool {
		return strings.ContainsRune(" ,，\r\n\t、;；", r)
	}) {
		if !slices.Contains(words, item) {
			words = append(words, item)
		}
	}
	return words
}

func (a *app) generate(ctx context.Context, words []string, level string) (story, error) {
	prompt := fmt.Sprintf("Write a 70–120 word English story at CEFR level %s. Use each of these words in its exact supplied spelling as a standalone word in the passage: %s. Return JSON with title, passage (two English paragraphs), translation (Simplified Chinese), caption (a short Chinese description of the scene), clues (exactly three separate emoji strings as visual memory cues in story order), vocabulary (an array of objects with word and meaning in Simplified Chinese, in supplied order).", level, strings.Join(words, ", "))
	body, err := json.Marshal(map[string]any{
		"model": a.model, "stream": false, "format": "json",
		"messages": []map[string]string{{"role": "user", "content": prompt}},
	})
	if err != nil {
		return story{}, err
	}
	request, err := http.NewRequestWithContext(ctx, "POST", a.base+"/api/chat", bytes.NewReader(body))
	if err != nil {
		return story{}, err
	}
	request.Header.Set("Content-Type", "application/json")
	response, err := http.DefaultClient.Do(request)
	if err != nil {
		return story{}, err
	}
	defer response.Body.Close()
	if response.StatusCode != 200 {
		return story{}, fmt.Errorf("Ollama returned %d", response.StatusCode)
	}
	var result struct {
		Message struct{ Content string }
	}
	if err := json.NewDecoder(io.LimitReader(response.Body, 128<<10)).Decode(&result); err != nil {
		return story{}, err
	}
	var s story
	if err := json.Unmarshal([]byte(result.Message.Content), &s); err != nil {
		return story{}, err
	}
	if strings.TrimSpace(s.Title) == "" || strings.TrimSpace(s.Passage) == "" || strings.TrimSpace(s.Translation) == "" || strings.TrimSpace(s.Caption) == "" || len(s.Clues) != 3 {
		return story{}, fmt.Errorf("Ollama omitted required story content")
	}
	for _, clue := range s.Clues {
		if strings.TrimSpace(clue) == "" || len([]rune(clue)) > 12 {
			return story{}, fmt.Errorf("invalid visual clue")
		}
	}
	tokens := strings.FieldsFunc(strings.ToLower(s.Passage), func(r rune) bool {
		return (r < 'a' || r > 'z') && r != '-' && r != '\'' && r != '’'
	})
	var ordered []vocabulary
	for _, item := range words {
		if !slices.Contains(tokens, item) {
			return story{}, fmt.Errorf("target word missing from passage: %s", item)
		}
		i := slices.IndexFunc(s.Vocabulary, func(entry vocabulary) bool {
			return strings.EqualFold(entry.Word, item) && strings.TrimSpace(entry.Meaning) != ""
		})
		if i < 0 {
			return story{}, fmt.Errorf("missing gloss for %s", item)
		}
		ordered = append(ordered, vocabulary{item, s.Vocabulary[i].Meaning})
	}
	var id [16]byte
	if _, err := rand.Read(id[:]); err != nil {
		return story{}, err
	}
	s.ID, s.Level, s.Reviews, s.Vocabulary = hex.EncodeToString(id[:]), level, 0, ordered
	return s, nil
}
