package sqlite

import (
	"context"
	"fmt"
	"strings"

	"github.com/pkg/errors"
	moderncsqlite "modernc.org/sqlite"
	sqlite3 "modernc.org/sqlite/lib"

	"github.com/usememos/memos/store"
)

func isSQLiteUniqueConstraintError(err error) bool {
	var sqliteErr *moderncsqlite.Error
	if errors.As(err, &sqliteErr) {
		return sqliteErr.Code() == sqlite3.SQLITE_CONSTRAINT_UNIQUE || sqliteErr.Code() == sqlite3.SQLITE_CONSTRAINT_PRIMARYKEY
	}
	return strings.Contains(err.Error(), "UNIQUE constraint failed")
}

func (d *DB) CreateFolder(ctx context.Context, create *store.Folder) (*store.Folder, error) {
	fields := []string{"`uid`", "`creator_id`", "`space_id`", "`name`", "`display_order`"}
	placeholders := []string{"?", "?", "?", "?", "?"}
	args := []any{create.UID, create.CreatorID, create.SpaceID, create.Name, create.DisplayOrder}

	stmt := "INSERT INTO `folder` (" + strings.Join(fields, ", ") + ") VALUES (" + strings.Join(placeholders, ", ") + ") RETURNING `id`, `created_ts`, `updated_ts`"
	if err := d.db.QueryRowContext(ctx, stmt, args...).Scan(&create.ID, &create.CreatedTs, &create.UpdatedTs); err != nil {
		if isSQLiteUniqueConstraintError(err) {
			return nil, store.ErrFolderNameConflict
		}
		return nil, errors.Wrap(err, "failed to create folder")
	}
	return create, nil
}

func (d *DB) ListFolders(ctx context.Context, find *store.FindFolder) ([]*store.Folder, error) {
	where, args := []string{"1 = 1"}, []any{}
	if find.ID != nil {
		where, args = append(where, "`f`.`id` = ?"), append(args, *find.ID)
	}
	if find.UID != nil {
		where, args = append(where, "`f`.`uid` = ?"), append(args, *find.UID)
	}
	if find.CreatorID != nil {
		where, args = append(where, "`f`.`creator_id` = ?"), append(args, *find.CreatorID)
	}
	if find.SpaceID != nil {
		where, args = append(where, "`f`.`space_id` = ?"), append(args, *find.SpaceID)
	}
	if find.Name != nil {
		where, args = append(where, "`f`.`name` = ?"), append(args, *find.Name)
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
		set, args = append(set, "`name` = ?"), append(args, *update.Name)
	}
	if update.DisplayOrder != nil {
		set, args = append(set, "`display_order` = ?"), append(args, *update.DisplayOrder)
	}
	if update.UpdatedTs != nil {
		set, args = append(set, "`updated_ts` = ?"), append(args, *update.UpdatedTs)
	} else {
		set = append(set, "`updated_ts` = strftime('%s', 'now')")
	}
	if len(set) == 0 {
		return nil
	}
	args = append(args, update.ID)
	stmt := fmt.Sprintf("UPDATE `folder` SET %s WHERE `id` = ?", strings.Join(set, ", "))
	if _, err := d.db.ExecContext(ctx, stmt, args...); err != nil {
		if isSQLiteUniqueConstraintError(err) {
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

	if _, err := tx.ExecContext(ctx, "UPDATE `memo` SET `folder_id` = NULL WHERE `folder_id` = ?", delete.ID); err != nil {
		return errors.Wrap(err, "failed to clear folder from memos")
	}
	if _, err := tx.ExecContext(ctx, "DELETE FROM `folder` WHERE `id` = ?", delete.ID); err != nil {
		return errors.Wrap(err, "failed to delete folder")
	}
	if err := tx.Commit(); err != nil {
		return errors.Wrap(err, "failed to commit delete folder transaction")
	}
	return nil
}
