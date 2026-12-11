package api

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/codewithMohak/DeceptionX/potctl/internal/storage"
	"github.com/moby/moby/api/types/container"
	"github.com/rs/zerolog"
)

type fakeDocker struct{}

func (fakeDocker) StartContainer(ctx context.Context, name string) error { return nil }
func (fakeDocker) StopContainer(ctx context.Context, name string) error  { return nil }
func (fakeDocker) ListContainers(ctx context.Context) ([]container.Summary, error) {
	return []container.Summary{}, nil
}

type fakeStore struct {
	actions []storage.ActionRecord
}

func (f *fakeStore) RecordAction(actionType, target, actor, reason, result string) error {
	return nil
}

func (f *fakeStore) ListActions(limit int) ([]storage.ActionRecord, error) {
	return f.actions, nil
}

func TestHandleActionsRequiresAPIKeyAndReturnsRecords(t *testing.T) {
	store := &fakeStore{
		actions: []storage.ActionRecord{
			{
				ID:         1,
				ActionType: "container.start",
				Target:     "cowrie",
				Actor:      "potctl-api",
				Reason:     "test",
				Result:     "Success",
				ExecutedAt: "2026-09-19 07:43:50",
			},
		},
	}
	srv := NewServer(fakeDocker{}, store, zerolog.Nop(), "secret-key", "admin-secret")
	router := srv.Router()

	unauthReq := httptest.NewRequest(http.MethodGet, "/actions", nil)
	unauthRec := httptest.NewRecorder()
	router.ServeHTTP(unauthRec, unauthReq)
	if unauthRec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 without key, got %d", unauthRec.Code)
	}

	authReq := httptest.NewRequest(http.MethodGet, "/actions", nil)
	authReq.Header.Set("X-API-Key", "secret-key")
	authRec := httptest.NewRecorder()
	router.ServeHTTP(authRec, authReq)
	if authRec.Code != http.StatusOK {
		t.Fatalf("expected 200 with valid key, got %d", authRec.Code)
	}

	var body struct {
		Actions []storage.ActionRecord `json:"actions"`
	}
	if err := json.NewDecoder(authRec.Body).Decode(&body); err != nil {
		t.Fatalf("failed to decode response: %v", err)
	}
	if len(body.Actions) != 1 || body.Actions[0].Target != "cowrie" {
		t.Fatalf("unexpected actions payload: %+v", body.Actions)
	}
}

func TestHandleToggleRequiresAdminKey(t *testing.T) {
	store := &fakeStore{}
	srv := NewServer(fakeDocker{}, store, zerolog.Nop(), "read-key", "admin-secret")
	router := srv.Router()

	payload := []byte(`{"target":"cowrie","action":"start","reason":"unit test"}`)

	// Read-only API key without admin key must be rejected with 403
	readOnlyReq := httptest.NewRequest(http.MethodPost, "/toggle", bytes.NewReader(payload))
	readOnlyReq.Header.Set("Content-Type", "application/json")
	readOnlyReq.Header.Set("X-API-Key", "read-key")
	readOnlyRec := httptest.NewRecorder()
	router.ServeHTTP(readOnlyRec, readOnlyReq)
	if readOnlyRec.Code != http.StatusForbidden {
		t.Fatalf("expected 403 without admin key, got %d", readOnlyRec.Code)
	}

	// Valid read key + valid admin key succeeds
	adminReq := httptest.NewRequest(http.MethodPost, "/toggle", bytes.NewReader(payload))
	adminReq.Header.Set("Content-Type", "application/json")
	adminReq.Header.Set("X-API-Key", "read-key")
	adminReq.Header.Set("X-Admin-Key", "admin-secret")
	adminRec := httptest.NewRecorder()
	router.ServeHTTP(adminRec, adminReq)
	if adminRec.Code != http.StatusOK {
		t.Fatalf("expected 200 with admin key, got %d (%s)", adminRec.Code, adminRec.Body.String())
	}
}
