using System.Text.Json;
using Joetpad.Application.Models;
using Joetpad.Application.Ports;

namespace Joetpad.Infrastructure.Persistence;

internal sealed class JsonWorkspaceRepository(string path) : IWorkspaceRepository
{
    internal static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web);
    internal Workspace? Pending { get; private set; }

    public async Task<Workspace> ReadAsync(CancellationToken cancellationToken)
    {
        var result = Workspace.Empty;
        if (File.Exists(path))
        {
            await using var stream = File.OpenRead(path);
            result = await JsonSerializer.DeserializeAsync<Workspace>(stream, Options, cancellationToken)
                ?? throw new InvalidDataException("Unable to read the saved session.");
        }
        return result;
    }

    public void Stage(Workspace workspace) => Pending = workspace;
}
