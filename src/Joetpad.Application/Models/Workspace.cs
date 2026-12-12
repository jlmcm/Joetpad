namespace Joetpad.Application.Models;

public sealed record Workspace(long Revision, Guid? ActiveId, IReadOnlyList<Document> Documents)
{
    public static Workspace Empty => new(0, null, []);
}
