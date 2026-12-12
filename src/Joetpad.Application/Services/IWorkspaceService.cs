using Joetpad.Application.Models;

namespace Joetpad.Application.Services;

public interface IWorkspaceService
{
    Task<Workspace> GetAsync(CancellationToken ct);
    Task<Workspace> ReplaceAsync(Workspace request, CancellationToken ct);
    Task<Workspace> PutDocumentAsync(Document document, long revision, CancellationToken ct);
    Task<Workspace> RemoveDocumentAsync(Guid id, long revision, CancellationToken ct);
}

public sealed class RevisionConflictException() : Exception("Another edit was saved first. Reload the workspace and retry.");
