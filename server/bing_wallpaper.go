package server

import (
	"context"
	"encoding/json"
	"net/http"
	"sync"
	"time"
)

type bingArchiveResponse struct {
	Images []struct {
		URL       string `json:"url"`
		Copyright string `json:"copyright"`
		Title     string `json:"title"`
	} `json:"images"`
}

type bingWallpaperPayload struct {
	URL       string `json:"url"`
	Copyright string `json:"copyright"`
	Title     string `json:"title"`
}

var bingWallpaperCache struct {
	mu        sync.Mutex
	payload   bingWallpaperPayload
	expiresAt time.Time
}

func handleBingWallpaper(w http.ResponseWriter, r *http.Request) {
	bingWallpaperCache.mu.Lock()
	if bingWallpaperCache.payload.URL != "" && time.Now().Before(bingWallpaperCache.expiresAt) {
		cached := bingWallpaperCache.payload
		bingWallpaperCache.mu.Unlock()
		writeBingJSON(w, cached)
		return
	}
	bingWallpaperCache.mu.Unlock()

	ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
	defer cancel()

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://www.bing.com/HPImageArchive.aspx?format=js&idx=0&n=1&mkt=zh-CN", nil)
	if err != nil {
		http.Error(w, "failed to create request", http.StatusInternalServerError)
		return
	}
	req.Header.Set("User-Agent", "Mozilla/5.0")

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		http.Error(w, "failed to fetch bing wallpaper", http.StatusBadGateway)
		return
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		http.Error(w, "bing wallpaper unavailable", http.StatusBadGateway)
		return
	}

	var archive bingArchiveResponse
	if err := json.NewDecoder(resp.Body).Decode(&archive); err != nil || len(archive.Images) == 0 {
		http.Error(w, "invalid bing wallpaper response", http.StatusBadGateway)
		return
	}

	img := archive.Images[0]
	imgURL := img.URL
	if len(imgURL) > 0 && imgURL[0] == '/' {
		imgURL = "https://www.bing.com" + imgURL
	}
	payload := bingWallpaperPayload{
		URL:       imgURL,
		Copyright: img.Copyright,
		Title:     img.Title,
	}

	bingWallpaperCache.mu.Lock()
	bingWallpaperCache.payload = payload
	bingWallpaperCache.expiresAt = time.Now().Add(time.Hour)
	bingWallpaperCache.mu.Unlock()

	writeBingJSON(w, payload)
}

func writeBingJSON(w http.ResponseWriter, payload bingWallpaperPayload) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "public, max-age=3600")
	_ = json.NewEncoder(w).Encode(payload)
}
