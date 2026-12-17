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

func convertFolderFromStore(folder *store.Folder, creatorUsername string, spaceName string) *apipb.Folder {
	return &apipb.Folder{
		Name:         buildFolderName(folder.UID),
		Creator:      BuildUserName(creatorUsername),
		Title:        folder.Name,
		DisplayOrder: folder.DisplayOrder,
		MemoCount:    folder.MemoCount,
		CreateTime:   timestamppb.New(time.Unix(folder.CreatedTs, 0)),
		UpdateTime:   timestamppb.New(time.Unix(folder.UpdatedTs, 0)),
		Space:        spaceName,
	}
}

func (s *APIService) resolveFolderSpace(ctx context.Context, spaceName string, user *store.User) (int32, string, error) {
	trimmed := strings.TrimSpace(spaceName)
	if trimmed == "" {
		return 0, "", nil
	}
	space, err := s.resolveSpaceForMemoPlacement(ctx, trimmed, user)
	if err != nil {
		return 0, "", err
	}
	return space.ID, "spaces/" + space.UID, nil
}

func (s *APIService) resolveFolderForMemoPlacement(ctx context.Context, folderName string, user *store.User, spaceID *int32) (*store.Folder, error) {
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
	targetSpaceID := int32(0)
	if spaceID != nil {
		targetSpaceID = *spaceID
	}
	if folder.SpaceID != targetSpaceID {
		return nil, status.Error(codes.InvalidArgument, "folder does not belong to the target space")
	}
	return folder, nil
}

// ListFolders returns all single-level folders belonging to the authenticated user in Home or a Space.
func (s *APIService) ListFolders(ctx context.Context, request *apipb.ListFoldersRequest) (*apipb.ListFoldersResponse, error) {
	user, err := s.fetchCurrentUser(ctx)
	if err != nil {
		return nil, status.Errorf(codes.Internal, "failed to get user")
	}
	if user == nil {
		return nil, status.Errorf(codes.Unauthenticated, "user not authenticated")
	}
	spaceID, spaceName, err := s.resolveFolderSpace(ctx, request.GetSpace(), user)
	if err != nil {
		return nil, err
	}

	folders, err := s.Store.ListFolders(ctx, &store.FindFolder{CreatorID: &user.ID, SpaceID: &spaceID})
	if err != nil {
		return nil, status.Errorf(codes.Internal, "failed to list folders: %v", err)
	}

	response := &apipb.ListFoldersResponse{
		Folders: make([]*apipb.Folder, 0, len(folders)),
	}
	for _, folder := range folders {
		response.Folders = append(response.Folders, convertFolderFromStore(folder, user.Username, spaceName))
	}
	return response, nil
}

// CreateFolder creates a new folder for the authenticated user in Home or a Space.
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
	spaceID, spaceName, err := s.resolveFolderSpace(ctx, request.Folder.GetSpace(), user)
	if err != nil {
		return nil, err
	}

	created, err := s.Store.CreateFolder(ctx, &store.Folder{
		CreatorID:    user.ID,
		SpaceID:      spaceID,
		Name:         title,
		DisplayOrder: request.Folder.DisplayOrder,
	})
	if err != nil {
		if stderrors.Is(err, store.ErrFolderNameConflict) {
			return nil, status.Errorf(codes.AlreadyExists, "folder %q already exists", title)
		}
		return nil, status.Errorf(codes.Internal, "failed to create folder: %v", err)
	}
	return convertFolderFromStore(created, user.Username, spaceName), nil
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
	spaceName := ""
	if updated.SpaceID > 0 {
		space, err := s.Store.GetSpace(ctx, &store.FindSpace{ID: &updated.SpaceID})
		if err != nil {
			return nil, status.Errorf(codes.Internal, "failed to load space for folder")
		}
		if space != nil {
			spaceName = "spaces/" + space.UID
		}
	}
	return convertFolderFromStore(updated, user.Username, spaceName), nil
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
