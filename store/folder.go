package store

import (
	"context"

	"github.com/lithammer/shortuuid/v4"
	"github.com/pkg/errors"
)

// ErrFolderNameConflict indicates a folder with the same name already exists for the user.
var ErrFolderNameConflict = errors.New("folder name already exists")

// Folder represents a single-level folder owned by a user for categorizing memos.
type Folder struct {
	ID           int32
	UID          string
	CreatorID    int32
	SpaceID      int32
	Name         string
	DisplayOrder int32
	CreatedTs    int64
	UpdatedTs    int64

	// Composed fields
	MemoCount int32
}

// FindFolder specifies criteria for querying folders.
type FindFolder struct {
	ID        *int32
	UID       *string
	CreatorID *int32
	SpaceID   *int32
	Name      *string
}

// UpdateFolder specifies fields to update on a folder.
type UpdateFolder struct {
	ID           int32
	Name         *string
	DisplayOrder *int32
	UpdatedTs    *int64
}

// DeleteFolder specifies which folder to delete.
type DeleteFolder struct {
	ID int32
}

// CreateFolder creates a new folder, generating a UID if omitted.
func (s *Store) CreateFolder(ctx context.Context, create *Folder) (*Folder, error) {
	if create.UID == "" {
		create.UID = shortuuid.New()
	}
	return s.driver.CreateFolder(ctx, create)
}

// ListFolders returns folders matching find.
func (s *Store) ListFolders(ctx context.Context, find *FindFolder) ([]*Folder, error) {
	return s.driver.ListFolders(ctx, find)
}

// GetFolder returns the single folder matching find, or nil when none matches.
func (s *Store) GetFolder(ctx context.Context, find *FindFolder) (*Folder, error) {
	list, err := s.driver.ListFolders(ctx, find)
	if err != nil {
		return nil, err
	}
	if len(list) == 0 {
		return nil, nil
	}
	return list[0], nil
}

// UpdateFolder updates a folder.
func (s *Store) UpdateFolder(ctx context.Context, update *UpdateFolder) error {
	return s.driver.UpdateFolder(ctx, update)
}

// DeleteFolder deletes a folder and unsets folder_id on any memos in that folder.
func (s *Store) DeleteFolder(ctx context.Context, delete *DeleteFolder) error {
	return s.driver.DeleteFolder(ctx, delete)
}
