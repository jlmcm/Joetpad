using Joetpad.Application.Models;
using Joetpad.Application.Ports;

namespace Joetpad.Application.Services;

public sealed class WorkspaceService(IUnitOfWorkFactory factory) : IWorkspaceService
{
    #region Queries
    public async Task<Workspace> GetAsync(CancellationToken ct)
    {
        await using var work = await factory.BeginAsync(ct);
        return await work.Workspaces.ReadAsync(ct);
    }
    #endregion

    #region Commands
    public Task<Workspace> ReplaceAsync(Workspace request, CancellationToken ct) =>
        ChangeAsync(request.Revision, _ => request, ct);

    public Task<Workspace> PutDocumentAsync(Document document, long revision, CancellationToken ct) =>
        ChangeAsync(revision, current =>
        {
            var documents = current.Documents.ToList();
            var index = documents.FindIndex(item => item.Id == document.Id);
            if (index < 0)
                documents.Add(document);
            else
                documents[index] = document;

            return current with { ActiveId = document.Id, Documents = documents };
        }, ct);

    public Task<Workspace> RemoveDocumentAsync(Guid id, long revision, CancellationToken ct) =>
        ChangeAsync(revision, current =>
        {
            var remaining = current.Documents.Where(d => d.Id != id).ToList();
            if (remaining.Count == current.Documents.Count)
                throw new KeyNotFoundException("Tab does not exist.");

            return current with
            {
                ActiveId = current.ActiveId == id ? remaining.LastOrDefault()?.Id : current.ActiveId,
                Documents = remaining
            };
        }, ct);

    private async Task<Workspace> ChangeAsync(long revision, Func<Workspace, Workspace> update, CancellationToken ct)
    {
        await using var work = await factory.BeginAsync(ct);
        var current = await work.Workspaces.ReadAsync(ct);
        if (current.Revision != revision)
            throw new RevisionConflictException();

        var next = update(current) with { Revision = checked(current.Revision + 1) };
        Validate(next);
        work.Workspaces.Stage(next);
        await work.CommitAsync(ct);
        return next;
    }

    private static void Validate(Workspace workspace)
    {
        var ids = new HashSet<Guid>();
        long length = 0;
        foreach (var tab in workspace.Documents)
        {
            if (tab is null || tab.Id == Guid.Empty || !ids.Add(tab.Id))
                throw new ArgumentException("Each tab needs a unique ID.");
            if (string.IsNullOrWhiteSpace(tab.Name) || tab.Name.Length > 255 || tab.Markdown is null)
                throw new ArgumentException("Each tab needs a name and text.");
            if (tab.Mode is not ("write" or "source" or "plain") ||
                tab.LineEnding is not ("LF" or "CRLF" or "CR") ||
                tab.Encoding is not ("UTF-8" or "UTF-8 BOM" or "UTF-16 LE" or "UTF-16 BE" or "Windows-1252"))
                throw new ArgumentException("Unsupported editor mode, line endings or encoding.");
            length += tab.Markdown.Length;
        }
        if (length > 96 * 1024 * 1024)
            throw new ArgumentException("The recovery session exceeds 96 million characters. Save and close some tabs.");
        if (ids.Count == 0 ? workspace.ActiveId != null : !ids.Contains(workspace.ActiveId ?? Guid.Empty))
            throw new ArgumentException("Select an existing tab.");
    }
    #endregion
}
