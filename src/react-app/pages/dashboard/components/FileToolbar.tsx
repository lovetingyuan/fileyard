import { useImperativeHandle, useRef, useState, type Ref } from "react";
import MdiChevronDown from "~icons/mdi/chevron-down";
import MdiClipboardFileOutline from "~icons/mdi/clipboard-file-outline";
import MdiClose from "~icons/mdi/close";
import MdiFileUpload from "~icons/mdi/file-upload";
import MdiFilePlus from "~icons/mdi/file-plus";
import MdiFolderPlus from "~icons/mdi/folder-plus";
import MdiFolderUpload from "~icons/mdi/folder-upload";
import MdiMagnify from "~icons/mdi/magnify";
import MdiRefresh from "~icons/mdi/refresh";
import MdiViewGrid from "~icons/mdi/view-grid";
import MdiViewList from "~icons/mdi/view-list";
import { Dropdown } from "../../../components/Dropdown";
import { useAppStore } from "../../../store";
import { cn } from "../../../utils/cn";
import { takeFileInputSelection } from "../../../utils/uploadInputSelection";
import {
  openNewTextFile,
  setDashboardSearchInput,
  setUploadType,
  startCreateFolder,
  toggleDashboardLayoutMode,
} from "../actions";
import { useDashboardFileView } from "../hooks/useDashboardFileView";
import { uploadDashboardFiles } from "../uploadFiles";
import { useClipboardUploadDialog } from "./ClipboardUploadButton";
import { BatchSelectionToolbar } from "./BatchSelectionToolbar";
import { FileBreadcrumbs } from "./FileBreadcrumbs";
import { FileSortMenu } from "./FileSortMenu";

function LayoutToggleButton({ className }: { className?: string }) {
  const { dashboardLayoutMode } = useAppStore();
  const isGridLayout = dashboardLayoutMode === "grid";
  const ToggleIcon = isGridLayout ? MdiViewList : MdiViewGrid;
  const tooltip = isGridLayout ? "切换到表格布局" : "切换到网格布局";

  return (
    <div className={cn("tooltip", className)} data-tip={tooltip}>
      <button
        type="button"
        className="btn btn-ghost btn-square btn-xs sm:btn-sm"
        aria-label={tooltip}
        aria-pressed={isGridLayout}
        onClick={toggleDashboardLayoutMode}
      >
        <ToggleIcon className="h-4 w-4 sm:h-5 sm:w-5" />
      </button>
    </div>
  );
}

type FileToolbarProps = {
  isCurrentPathLocked?: boolean;
  isCurrentPathMissing?: boolean;
  lockedProtectedPath?: string | null;
  ref?: Ref<FileToolbarHandle>;
};

export type FileToolbarHandle = {
  focusSearchInput: () => void;
};

export function FileToolbar({
  isCurrentPathLocked = false,
  isCurrentPathMissing = false,
  lockedProtectedPath = null,
  ref,
}: FileToolbarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const { getUniqueFolderName, isRefreshing, refresh, searchInputValue } = useDashboardFileView();
  const {
    creatingFolder,
    isCreatingNewFolder,
    movingPath,
    renamingPath,
    savingTextFile,
    selectedDashboardTargets,
  } = useAppStore();
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const isBatchSelectionActive = selectedDashboardTargets.length > 0;
  const isCurrentPathUnavailable = isCurrentPathMissing || isCurrentPathLocked;
  const isSearchExpanded = searchInputValue.length > 0;
  const isSearchActive = isSearchFocused || isSearchExpanded;
  const hiddenWhileSearching = isSearchActive ? "hidden" : undefined;
  const isFileMutationDisabled = Boolean(renamingPath || movingPath);
  const { clipboardUploadDialog, openClipboardUploadDialog } = useClipboardUploadDialog({
    isFileMutationDisabled,
  });

  const folderInputCallbackRef = (node: HTMLInputElement | null) => {
    folderInputRef.current = node;
    if (node) {
      node.setAttribute("webkitdirectory", "");
      node.setAttribute("directory", "");
    }
  };

  const handleUploadSelection = (
    event: React.ChangeEvent<HTMLInputElement>,
    source: "file" | "folder",
  ) => {
    const files = takeFileInputSelection(event.target);
    void uploadDashboardFiles({ files, source, isFileMutationDisabled });
  };

  const focusSearchInput = () => {
    searchInputRef.current?.focus();
  };

  useImperativeHandle(
    ref,
    () => ({
      focusSearchInput: () => {
        requestAnimationFrame(() => {
          searchInputRef.current?.focus();
        });
      },
    }),
    [],
  );

  const closeOrClearSearchInput = () => {
    if (isSearchExpanded) {
      setDashboardSearchInput("");
      searchInputRef.current?.focus();
      return;
    }

    searchInputRef.current?.blur();
  };

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-5">
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        multiple
        aria-label="选择上传文件"
        onChange={(event) => handleUploadSelection(event, "file")}
      />
      <input
        ref={folderInputCallbackRef}
        type="file"
        className="hidden"
        aria-label="选择上传文件夹"
        onChange={(event) => handleUploadSelection(event, "folder")}
      />

      <FileBreadcrumbs
        isCurrentPathLocked={isCurrentPathLocked}
        isCurrentPathMissing={isCurrentPathMissing}
        isNavigationDisabled={isBatchSelectionActive}
        lockedProtectedPath={lockedProtectedPath}
      />

      {!isCurrentPathUnavailable && isBatchSelectionActive ? <BatchSelectionToolbar /> : null}

      {!isCurrentPathUnavailable && !isBatchSelectionActive ? (
        <div
          className={cn(
            "ml-auto flex max-w-full min-w-0 flex-wrap items-center justify-end gap-x-1 gap-y-2 sm:gap-4",
            isSearchActive ? "basis-64 grow-[999]" : "w-max",
          )}
        >
          <Dropdown
            containerClassName={cn("shrink-0", hiddenWhileSearching)}
            trigger={
              <>
                <MdiFileUpload className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                上传
                <MdiChevronDown className="h-3.5 w-3.5 opacity-70 sm:h-4 sm:w-4" />
              </>
            }
            triggerClassName="btn btn-primary btn-sm h-7 gap-0.5 px-1.5 sm:h-8 sm:gap-1.5 sm:px-3"
            triggerAriaLabel="上传"
            disabled={isFileMutationDisabled}
            placement="bottom-end"
            contentClassName="menu menu-md bg-base-200 rounded-box z-20 mt-1 w-44 border border-base-300/60 p-2 shadow-lg space-y-1"
          >
            <li>
              <button
                type="button"
                className="gap-2"
                onClick={() => {
                  setUploadType("file");
                  fileInputRef.current?.click();
                }}
                disabled={isFileMutationDisabled}
                aria-label="上传文件"
              >
                <MdiFileUpload className="h-4 w-4 text-primary" />
                上传文件
              </button>
            </li>
            <li>
              <button
                type="button"
                className="gap-2"
                onClick={() => {
                  setUploadType("folder");
                  folderInputRef.current?.click();
                }}
                disabled={isFileMutationDisabled}
                aria-label="上传文件夹"
              >
                <MdiFolderUpload className="h-4 w-4 text-secondary" />
                上传文件夹
              </button>
            </li>
            <li>
              <button
                type="button"
                className="gap-2"
                onClick={openClipboardUploadDialog}
                disabled={isFileMutationDisabled}
                aria-label="上传粘贴板"
              >
                <MdiClipboardFileOutline className="h-4 w-4 text-accent" />
                上传粘贴板
              </button>
            </li>
          </Dropdown>
          <Dropdown
            containerClassName={cn("shrink-0", hiddenWhileSearching)}
            trigger={
              <>
                <MdiFilePlus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                新建
                <MdiChevronDown className="h-3.5 w-3.5 opacity-70 sm:h-4 sm:w-4" />
              </>
            }
            triggerClassName="btn btn-accent btn-sm h-7 gap-0.5 px-1.5 sm:h-8 sm:gap-1.5 sm:px-3"
            triggerAriaLabel="新建"
            disabled={isFileMutationDisabled}
            placement="bottom-end"
            contentClassName="menu menu-md bg-base-200 rounded-box z-20 mt-1 w-44 border border-base-300/60 p-2 shadow-lg space-y-1"
          >
            <li>
              <button
                type="button"
                className="gap-2"
                disabled={savingTextFile || isFileMutationDisabled}
                onClick={openNewTextFile}
                aria-label="新建文本文件"
              >
                <MdiFilePlus className="h-4 w-4 text-accent" />
                新建文本文件
              </button>
            </li>
            <li>
              <button
                type="button"
                className="gap-2"
                disabled={creatingFolder || isCreatingNewFolder || isFileMutationDisabled}
                onClick={() => startCreateFolder(getUniqueFolderName("新建文件夹"))}
                aria-label="新建文件夹"
              >
                {creatingFolder ? (
                  <span className="loading loading-spinner" aria-hidden="true" />
                ) : (
                  <MdiFolderPlus className="h-4 w-4 text-secondary" />
                )}
                新建文件夹
              </button>
            </li>
          </Dropdown>
          <LayoutToggleButton className={hiddenWhileSearching} />
          <FileSortMenu className={hiddenWhileSearching} />
          <div
            className={cn(
              "group/search relative max-w-full min-w-0 shrink-0 sm:h-8",
              isSearchActive ? "h-8 w-full max-w-sm" : "h-6 w-6 sm:w-8",
            )}
          >
            <div className="absolute inset-0 overflow-hidden rounded-field">
              <input
                ref={searchInputRef}
                type="text"
                className={cn(
                  "placeholder:text-[12px] input input-sm absolute top-0 right-0 h-8 w-full min-w-0 pr-9",
                  isSearchActive
                    ? "border-base-300 bg-base-100 opacity-100 outline-none"
                    : "border-transparent bg-transparent opacity-0",
                )}
                placeholder="Search current folder"
                value={searchInputValue}
                aria-label="搜索当前文件夹"
                onFocus={() => setIsSearchFocused(true)}
                onBlur={() => setIsSearchFocused(false)}
                onChange={(event) => setDashboardSearchInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    setDashboardSearchInput("");
                    event.currentTarget.blur();
                  }
                }}
              />
            </div>
            <div className="pointer-events-none absolute inset-0 rounded-field transition-shadow duration-150 ease-in-out group-focus-within/search:ring-2 group-focus-within/search:ring-base-content/15" />
            <div
              className={cn("tooltip absolute inset-y-0 right-0 z-10", isSearchActive && "hidden")}
              data-tip="Search"
            >
              <button
                type="button"
                className="btn btn-ghost btn-square btn-xs h-6 w-6 sm:btn-sm sm:h-8 sm:w-8"
                onMouseDown={(event) => event.preventDefault()}
                onClick={focusSearchInput}
                aria-label="搜索文件"
              >
                <MdiMagnify className="h-4 w-4 sm:h-5 sm:w-5" />
              </button>
            </div>
            {isSearchActive && (
              <button
                type="button"
                className="btn btn-ghost btn-square btn-xs absolute inset-y-0 right-1 z-10 my-auto h-6 min-h-6 w-6 text-base-content/50 hover:text-base-content"
                onMouseDown={(event) => event.preventDefault()}
                onClick={closeOrClearSearchInput}
                aria-label={isSearchExpanded ? "清空搜索" : "关闭搜索"}
              >
                <MdiClose className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className={cn("tooltip shrink-0", hiddenWhileSearching)} data-tip="Refresh">
            <button
              type="button"
              className="btn btn-ghost btn-square btn-xs sm:btn-sm"
              disabled={isRefreshing}
              onClick={() => void refresh()}
              aria-label="刷新文件列表"
            >
              {isRefreshing ? (
                <span
                  className="loading loading-spinner loading-xs sm:loading-sm"
                  aria-hidden="true"
                />
              ) : (
                <MdiRefresh className="h-4 w-4 sm:h-5 sm:w-5" />
              )}
            </button>
          </div>
          {clipboardUploadDialog}
        </div>
      ) : null}
    </div>
  );
}
