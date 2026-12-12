using System.Text.Json;
using Joetpad.Application.Ports;

namespace Joetpad.Infrastructure.Persistence;

internal sealed class JsonUnitOfWork(string path, SemaphoreSlim gate) : IUnitOfWork
{
    private readonly JsonWorkspaceRepository _repository = new(path);
    private bool _disposed;
    private bool _committed;
    public IWorkspaceRepository Workspaces => _repository;

    public async Task CommitAsync(CancellationToken cancellationToken)
    {
        ObjectDisposedException.ThrowIf(_disposed, this);
        if (_committed || _repository.Pending is null)
            throw new InvalidOperationException("Stage one change before committing.");

        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        var temporary = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            await using (var output = new FileStream(temporary, FileMode.CreateNew, FileAccess.Write,
                FileShare.None, 65536, FileOptions.Asynchronous | FileOptions.WriteThrough))
            {
                await JsonSerializer.SerializeAsync(output, _repository.Pending,
                    JsonWorkspaceRepository.Options, cancellationToken);
                await output.FlushAsync(cancellationToken);
            }
            cancellationToken.ThrowIfCancellationRequested();
            File.Move(temporary, path, overwrite: true);
            _committed = true;
        }
        finally
        {
            File.Delete(temporary);
        }
    }

    public ValueTask DisposeAsync()
    {
        if (!_disposed)
        {
            _disposed = true;
            gate.Release();
        }
        return ValueTask.CompletedTask;
    }
}
