package postgres

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/lib/pq"
	"github.com/pkg/errors"

	"github.com/usememos/memos/store"
)

func isPostgresUniqueError(err error) bool {
	var pgErr *pq.Error
	if errors.As(err, &pgErr) {
		return pgErr.Code == "23505"
	}
	return false
}

func (d *DB) CreateFolder(ctx context.Context, create *store.Folder) (*store.Folder, error) {
	stmt := "INSERT INTO folder (uid, creator_id, space_id, name, display_order) VALUES ($1, $2, $3, $4, $5) RETURNING id, created_ts, updated_ts"
	if err := d.db.QueryRowContext(ctx, stmt, create.UID, create.CreatorID, create.SpaceID, create.Name, create.DisplayOrder).Scan(&create.ID, &create.CreatedTs, &create.UpdatedTs); err != nil {
		if isPostgresUniqueError(err) {
			return nil, store.ErrFolderNameConflict
		}
		return nil, errors.Wrap(err, "failed to create folder")
	}
	return create, nil
}

func (d *DB) ListFolders(ctx context.Context, find *store.FindFolder) ([]*store.Folder, error) {
	where, args := []string{"1 = 1"}, []any{}
	if find.ID != nil {
		where, args = append(where, fmt.Sprintf("f.id = $%d", len(args)+1)), append(args, *find.ID)
	}
	if find.UID != nil {
		where, args = append(where, fmt.Sprintf("f.uid = $%d", len(args)+1)), append(args, *find.UID)
	}
	if find.CreatorID != nil {
		where, args = append(where, fmt.Sprintf("f.creator_id = $%d", len(args)+1)), append(args, *find.CreatorID)
	}
	if find.SpaceID != nil {
		where, args = append(where, fmt.Sprintf("f.space_id = $%d", len(args)+1)), append(args, *find.SpaceID)
	}
	if find.Name != nil {
		where, args = append(where, fmt.Sprintf("f.name = $%d", len(args)+1)), append(args, *find.Name)
	}

	query := `
		SELECT
			f.id,
			f.uid,
			f.creator_id,
			f.space_id,
			f.name,
			f.display_order,
			f.created_ts,
			f.updated_ts,
			COUNT(m.id) AS memo_count
		FROM folder AS f
		LEFT JOIN memo AS m ON m.folder_id = f.id AND m.row_status = 'NORMAL'
		WHERE ` + strings.Join(where, " AND ") + `
		GROUP BY f.id
		ORDER BY f.display_order ASC, f.id ASC
	`

	rows, err := d.db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, errors.Wrap(err, "failed to list folders")
	}
	defer rows.Close()

	list := []*store.Folder{}
	for rows.Next() {
		var folder store.Folder
		if err := rows.Scan(
			&folder.ID,
			&folder.UID,
			&folder.CreatorID,
			&folder.SpaceID,
			&folder.Name,
			&folder.DisplayOrder,
			&folder.CreatedTs,
			&folder.UpdatedTs,
			&folder.MemoCount,
		); err != nil {
			return nil, errors.Wrap(err, "failed to scan folder")
		}
		list = append(list, &folder)
	}
	if err := rows.Err(); err != nil {
		return nil, errors.Wrap(err, "failed to iterate folders")
	}
	return list, nil
}

func (d *DB) UpdateFolder(ctx context.Context, update *store.UpdateFolder) error {
	set, args := []string{}, []any{}
	if update.Name != nil {
		set, args = append(set, fmt.Sprintf("name = $%d", len(args)+1)), append(args, *update.Name)
	}
	if update.DisplayOrder != nil {
		set, args = append(set, fmt.Sprintf("display_order = $%d", len(args)+1)), append(args, *update.DisplayOrder)
	}
	updatedTs := time.Now().Unix()
	if update.UpdatedTs != nil {
		updatedTs = *update.UpdatedTs
	}
	set, args = append(set, fmt.Sprintf("updated_ts = $%d", len(args)+1)), append(args, updatedTs)
	args = append(args, update.ID)

	stmt := fmt.Sprintf("UPDATE folder SET %s WHERE id = $%d", strings.Join(set, ", "), len(args))
	if _, err := d.db.ExecContext(ctx, stmt, args...); err != nil {
		if isPostgresUniqueError(err) {
			return store.ErrFolderNameConflict
		}
		return errors.Wrap(err, "failed to update folder")
	}
	return nil
}

func (d *DB) DeleteFolder(ctx context.Context, delete *store.DeleteFolder) error {
	tx, err := d.db.BeginTx(ctx, nil)
	if err != nil {
		return errors.Wrap(err, "failed to start delete folder transaction")
	}
	defer func() { _ = tx.Rollback() }()

	if _, err := tx.ExecContext(ctx, "UPDATE memo SET folder_id = NULL WHERE folder_id = $1", delete.ID); err != nil {
		return errors.Wrap(err, "failed to clear folder from memos")
	}
	if _, err := tx.ExecContext(ctx, "DELETE FROM folder WHERE id = $1", delete.ID); err != nil {
		return errors.Wrap(err, "failed to delete folder")
	}
	if err := tx.Commit(); err != nil {
		return errors.Wrap(err, "failed to commit delete folder transaction")
	}
	return nil
}
