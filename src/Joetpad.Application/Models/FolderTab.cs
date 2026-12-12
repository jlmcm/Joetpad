namespace Joetpad.Application.Models;

public sealed record FolderTab(
    Guid Id,
    string Name,
    string Path,
    int Position,
    IReadOnlyList<Guid> DocumentIds,
    Guid? SelectedId);
