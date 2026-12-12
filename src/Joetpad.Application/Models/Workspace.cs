namespace Joetpad.Application.Models;

public sealed record Workspace(
    long Revision,
    Guid? ActiveId,
    IReadOnlyList<Document> Documents,
    IReadOnlyList<FolderTab>? Folders = null)
{
    public static Workspace Empty => new(0, null, []);
}
