package api

import (
	"context"
	stderrors "errors"
	"strings"
	"time"

	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
	"google.golang.org/protobuf/types/known/emptypb"
	"google.golang.org/protobuf/types/known/timestamppb"

	apipb "github.com/usememos/memos/proto/gen/api"
	"github.com/usememos/memos/store"
)

const folderNamePrefix = "folders/"

func buildFolderName(uid string) string {
	return folderNamePrefix + uid
}

func extractFolderUID(name string) (string, error) {
	if !strings.HasPrefix(name, folderNamePrefix) {
		return "", status.Errorf(codes.InvalidArgument, "invalid folder name: %q", name)
	}
	uid := strings.TrimPrefix(name, folderNamePrefix)
	if uid == "" || strings.Contains(uid, "/") {
		return "", status.Errorf(codes.InvalidArgument, "invalid folder name: %q", name)
	}
	return uid, nil
}

func convertFolderFromStore(folder *store.Folder, creatorUsername string) *apipb.Folder {
	return &apipb.Folder{
		Name:         buildFolderName(folder.UID),
		Creator:      BuildUserName(creatorUsername),
		Title:        folder.Name,
		DisplayOrder: folder.DisplayOrder,
		MemoCount:    folder.MemoCount,
		CreateTime:   timestamppb.New(time.Unix(folder.CreatedTs, 0)),
		UpdateTime:   timestamppb.New(time.Unix(folder.UpdatedTs, 0)),
	}
}

func (s *APIService) resolveFolderForMemoPlacement(ctx context.Context, folderName string, user *store.User) (*store.Folder, error) {
	uid, err := extractFolderUID(folderName)
	if err != nil {
		return nil, err
	}
	folder, err := s.Store.GetFolder(ctx, &store.FindFolder{UID: &uid})
	if err != nil {
		return nil, status.Errorf(codes.Internal, "failed to get folder: %v", err)
	}
	if folder == nil {
		return nil, status.Errorf(codes.NotFound, "folder %q not found", folderName)
	}
	if folder.CreatorID != user.ID {
		return nil, status.Error(codes.PermissionDenied, "permission denied to place memo in this folder")
	}
	return folder, nil
}

// ListFolders returns all single-level folders belonging to the authenticated user.
func (s *APIService) ListFolders(ctx context.Context, _ *apipb.ListFoldersRequest) (*apipb.ListFoldersResponse, error) {
	user, err := s.fetchCurrentUser(ctx)
	if err != nil {
		return nil, status.Errorf(codes.Internal, "failed to get user")
	}
	if user == nil {
		return nil, status.Errorf(codes.Unauthenticated, "user not authenticated")
	}

	folders, err := s.Store.ListFolders(ctx, &store.FindFolder{CreatorID: &user.ID})
	if err != nil {
		return nil, status.Errorf(codes.Internal, "failed to list folders: %v", err)
	}

	response := &apipb.ListFoldersResponse{
		Folders: make([]*apipb.Folder, 0, len(folders)),
	}
	for _, folder := range folders {
		response.Folders = append(response.Folders, convertFolderFromStore(folder, user.Username))
	}
	return response, nil
}

// CreateFolder creates a new folder for the authenticated user.
func (s *APIService) CreateFolder(ctx context.Context, request *apipb.CreateFolderRequest) (*apipb.Folder, error) {
	user, err := s.fetchCurrentUser(ctx)
	if err != nil {
		return nil, status.Errorf(codes.Internal, "failed to get user")
	}
	if user == nil {
		return nil, status.Errorf(codes.Unauthenticated, "user not authenticated")
	}
	if request.Folder == nil {
		return nil, status.Error(codes.InvalidArgument, "folder is required")
	}
	title := strings.TrimSpace(request.Folder.Title)
	if title == "" {
		return nil, status.Error(codes.InvalidArgument, "folder title is required")
	}

	created, err := s.Store.CreateFolder(ctx, &store.Folder{
		CreatorID:    user.ID,
		Name:         title,
		DisplayOrder: request.Folder.DisplayOrder,
	})
	if err != nil {
		if stderrors.Is(err, store.ErrFolderNameConflict) {
			return nil, status.Errorf(codes.AlreadyExists, "folder %q already exists", title)
		}
		return nil, status.Errorf(codes.Internal, "failed to create folder: %v", err)
	}
	return convertFolderFromStore(created, user.Username), nil
}

// UpdateFolder renames or reorders a folder owned by the authenticated user.
func (s *APIService) UpdateFolder(ctx context.Context, request *apipb.UpdateFolderRequest) (*apipb.Folder, error) {
	user, err := s.fetchCurrentUser(ctx)
	if err != nil {
		return nil, status.Errorf(codes.Internal, "failed to get user")
	}
	if user == nil {
		return nil, status.Errorf(codes.Unauthenticated, "user not authenticated")
	}
	if request.Folder == nil {
		return nil, status.Error(codes.InvalidArgument, "folder is required")
	}
	uid, err := extractFolderUID(request.Folder.Name)
	if err != nil {
		return nil, err
	}
	existing, err := s.Store.GetFolder(ctx, &store.FindFolder{UID: &uid})
	if err != nil {
		return nil, status.Errorf(codes.Internal, "failed to get folder: %v", err)
	}
	if existing == nil {
		return nil, status.Errorf(codes.NotFound, "folder %q not found", request.Folder.Name)
	}
	if existing.CreatorID != user.ID {
		return nil, status.Error(codes.PermissionDenied, "permission denied")
	}

	update := &store.UpdateFolder{ID: existing.ID}
	updateAll := request.UpdateMask == nil || len(request.UpdateMask.Paths) == 0
	for _, path := range request.GetUpdateMask().GetPaths() {
		if path == "title" {
			title := strings.TrimSpace(request.Folder.Title)
			if title == "" {
				return nil, status.Error(codes.InvalidArgument, "folder title cannot be empty")
			}
			update.Name = &title
		}
		if path == "display_order" {
			order := request.Folder.DisplayOrder
			update.DisplayOrder = &order
		}
	}
	if updateAll {
		title := strings.TrimSpace(request.Folder.Title)
		if title == "" {
			return nil, status.Error(codes.InvalidArgument, "folder title cannot be empty")
		}
		order := request.Folder.DisplayOrder
		update.Name = &title
		update.DisplayOrder = &order
	}

	if err := s.Store.UpdateFolder(ctx, update); err != nil {
		if stderrors.Is(err, store.ErrFolderNameConflict) {
			return nil, status.Error(codes.AlreadyExists, "folder with that name already exists")
		}
		return nil, status.Errorf(codes.Internal, "failed to update folder: %v", err)
	}

	updated, err := s.Store.GetFolder(ctx, &store.FindFolder{ID: &existing.ID})
	if err != nil || updated == nil {
		return nil, status.Errorf(codes.Internal, "failed to reload folder")
	}
	return convertFolderFromStore(updated, user.Username), nil
}

// DeleteFolder deletes a folder owned by the authenticated user and unfiles its memos.
func (s *APIService) DeleteFolder(ctx context.Context, request *apipb.DeleteFolderRequest) (*emptypb.Empty, error) {
	user, err := s.fetchCurrentUser(ctx)
	if err != nil {
		return nil, status.Errorf(codes.Internal, "failed to get user")
	}
	if user == nil {
		return nil, status.Errorf(codes.Unauthenticated, "user not authenticated")
	}
	uid, err := extractFolderUID(request.Name)
	if err != nil {
		return nil, err
	}
	existing, err := s.Store.GetFolder(ctx, &store.FindFolder{UID: &uid})
	if err != nil {
		return nil, status.Errorf(codes.Internal, "failed to get folder: %v", err)
	}
	if existing == nil {
		return nil, status.Errorf(codes.NotFound, "folder %q not found", request.Name)
	}
	if existing.CreatorID != user.ID {
		return nil, status.Error(codes.PermissionDenied, "permission denied")
	}

	if err := s.Store.DeleteFolder(ctx, &store.DeleteFolder{ID: existing.ID}); err != nil {
		return nil, status.Errorf(codes.Internal, "failed to delete folder: %v", err)
	}
	return &emptypb.Empty{}, nil
}
