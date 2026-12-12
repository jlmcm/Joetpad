using Joetpad.Application.Models;
using Joetpad.Application.Services;
using Joetpad.Infrastructure.Persistence;

var directory = Path.Combine(Path.GetTempPath(), "JoetpadTest-" + Guid.NewGuid().ToString("N"));
var ct = CancellationToken.None;
using var factory = new JsonUnitOfWorkFactory(directory);
IWorkspaceService service = new WorkspaceService(factory);
var tab = new Document(Guid.NewGuid(), "Trip.md", "# Packing list");
void Assert(bool check, string test)
{
    if (!check) throw new Exception("Failed " + test);
    Console.WriteLine("PASS " + test);
}

try
{
    Assert((await service.GetAsync(ct)).Revision == 0, "initial session");
    await using (var work = await factory.BeginAsync(ct))
        work.Workspaces.Stage(new Workspace(1, tab.Id, [tab]));
    Assert((await service.GetAsync(ct)).Documents.Count == 0, "uncommitted changes rolled back");
    var created = await service.PutDocumentAsync(tab, 0, ct);
    Assert(created.Revision == 1, "revision advanced on commit");
    var changed = tab with {Markdown = "# Trip\n\n<img src=\"data:image/png;base64,abcd\" width=\"340\" alt=\"Map\">"};
    await service.PutDocumentAsync(changed, 1, ct);
    Assert((await service.GetAsync(ct)).Documents.Single() == changed, "embedded image round trip");
    var conflict = false;
    try { await service.PutDocumentAsync(tab, 0, ct); }
    catch (RevisionConflictException) { conflict = true; }
    Assert(conflict, "stale write rejected");
    var duplicate = false;
    try { await service.ReplaceAsync(new Workspace(2, tab.Id, [tab, tab]), ct); }
    catch (ArgumentException) { duplicate = true; }
    Assert(duplicate, "duplicate tabs rejected");
    Assert((await service.GetAsync(ct)).Revision == 2, "failed changes do not advance revision");
    var removed = await service.RemoveDocumentAsync(tab.Id, 2, ct);
    Assert(removed.ActiveId == null && removed.Documents.Count == 0, "last tab removed");
    var folder = new FolderTab(Guid.NewGuid(), "Demo", directory, 0, [tab.Id], tab.Id);
    await service.ReplaceAsync(new Workspace(3, tab.Id, [tab], [folder]), ct);
    var restored = await service.GetAsync(ct);
    Assert(restored.Folders!.Single().SelectedId == tab.Id, "folder selection restored");
    var duplicateFile = false;
    try
    {
        await service.ReplaceAsync(new Workspace(4, tab.Id, [tab],
            [folder, folder with { Id = Guid.NewGuid(), Position = 1 }]), ct);
    }
    catch (ArgumentException) { duplicateFile = true; }
    Assert(duplicateFile, "prevent duplicate folder membership");
    var emptyFolder = await service.RemoveDocumentAsync(tab.Id, 4, ct);
    Assert(emptyFolder.ActiveId == folder.Id && emptyFolder.Folders!.Single().DocumentIds.Count == 0,
        "removing the last file keeps the folder open");
    Assert(!Directory.EnumerateFiles(directory, "*.tmp").Any(), "no temporary files left");
}
finally
{
    if (Directory.Exists(directory)) Directory.Delete(directory, true);
}
