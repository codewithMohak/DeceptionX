package storage

import (
	"database/sql"
	_ "embed"
	"fmt"

	_ "modernc.org/sqlite"
)

type Store struct {
	db *sql.DB
}

//go:embed schema.sql
var schemaSQL string

func New(path string) (*Store, error) {
	db, err := sql.Open("sqlite", path)
	if err != nil {
		return nil, err
	}
	if err := db.Ping(); err != nil {
		db.Close()
		return nil, err
	}
	if _, err := db.Exec(`PRAGMA journal_mode=WAL`); err != nil {
		db.Close()
		return nil, err
	}
	if err := initializeSchema(db); err != nil {
		db.Close()
		return nil, err
	}
	return &Store{db: db}, nil
}

func initializeSchema(db *sql.DB) error {
	if _, err := db.Exec(schemaSQL); err != nil {
		return fmt.Errorf("execute schema: %w", err)
	}
	return nil
}

type ActionRecord struct {
	ID         int64  `json:"id"`
	ActionType string `json:"action_type"`
	Target     string `json:"target"`
	Actor      string `json:"actor"`
	Reason     string `json:"reason"`
	Result     string `json:"result"`
	ExecutedAt string `json:"executed_at"`
}

func (s *Store) RecordAction(
	actionType string,
	target string,
	actor string,
	reason string,
	result string,
) error {
	_, err := s.db.Exec(
		`INSERT INTO action
			(action_type, target, actor, reason, result)
		 VALUES (?, ?, ?, ?, ?)`,
		actionType,
		target,
		actor,
		reason,
		result,
	)

	return err
}

func (s *Store) ListActions(limit int) ([]ActionRecord, error) {
	if limit <= 0 || limit > 200 {
		limit = 50
	}

	rows, err := s.db.Query(
		`SELECT id, action_type, target, actor, COALESCE(reason, ''), COALESCE(result, ''), executed_at
		 FROM action
		 ORDER BY id DESC
		 LIMIT ?`,
		limit,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	records := make([]ActionRecord, 0)
	for rows.Next() {
		var rec ActionRecord
		if err := rows.Scan(
			&rec.ID,
			&rec.ActionType,
			&rec.Target,
			&rec.Actor,
			&rec.Reason,
			&rec.Result,
			&rec.ExecutedAt,
		); err != nil {
			return nil, err
		}
		records = append(records, rec)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return records, nil
}

func (s *Store) Close() error {
	return s.db.Close()
}
