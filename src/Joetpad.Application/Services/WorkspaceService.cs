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

            var folders = current.Folders?.Select(folder => folder.DocumentIds.Contains(document.Id)
                ? folder with { SelectedId = document.Id }
                : folder).ToList();
            return current with { ActiveId = document.Id, Documents = documents, Folders = folders };
        }, ct);

    public Task<Workspace> RemoveDocumentAsync(Guid id, long revision, CancellationToken ct) =>
        ChangeAsync(revision, current =>
        {
            var remaining = current.Documents.Where(d => d.Id != id).ToList();
            if (remaining.Count == current.Documents.Count)
                throw new KeyNotFoundException("Tab does not exist.");

            var folders = current.Folders?.Select(folder =>
            {
                var children = folder.DocumentIds.Where(child => child != id).ToList();
                Guid? selected = folder.SelectedId == id
                    ? (children.Count == 0 ? null : children[^1])
                    : folder.SelectedId;
                return folder with { DocumentIds = children, SelectedId = selected };
            }).ToList();
            var owner = current.Folders?.FirstOrDefault(folder => folder.DocumentIds.Contains(id));
            Guid? next = remaining.LastOrDefault()?.Id ?? folders?.FirstOrDefault()?.Id;
            if (owner is not null)
                next = folders!.Single(folder => folder.Id == owner.Id).SelectedId ?? owner.Id;

            return current with
            {
                ActiveId = current.ActiveId == id ? next : current.ActiveId,
                Documents = remaining,
                Folders = folders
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
        var assigned = new HashSet<Guid>();
        var documentIds = ids.ToHashSet();
        foreach (var folder in workspace.Folders ?? [])
        {
            if (folder is null || folder.Id == Guid.Empty || !ids.Add(folder.Id) ||
                string.IsNullOrWhiteSpace(folder.Name) || string.IsNullOrWhiteSpace(folder.Path) ||
                folder.Position < 0 || folder.DocumentIds is null)
                throw new ArgumentException("Invalid folder tab.");
            foreach (var child in folder.DocumentIds)
                if (!documentIds.Contains(child) || !assigned.Add(child))
                    throw new ArgumentException("Each folder file must be an open document in only one folder.");
            if (folder.DocumentIds.Count == 0 ? folder.SelectedId is not null :
                !folder.DocumentIds.Contains(folder.SelectedId ?? Guid.Empty))
                throw new ArgumentException("Select an open file in the folder.");
        }
        if (length > 96 * 1024 * 1024)
            throw new ArgumentException("The recovery session exceeds 96 million characters. Save and close some tabs.");
        if (ids.Count == 0 ? workspace.ActiveId != null : !ids.Contains(workspace.ActiveId ?? Guid.Empty))
            throw new ArgumentException("Select an existing tab.");
    }
    #endregion
}
