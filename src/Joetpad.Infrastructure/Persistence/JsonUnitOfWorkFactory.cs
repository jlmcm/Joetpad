using Joetpad.Application.Ports;

namespace Joetpad.Infrastructure.Persistence;

// A single instance serializes read/modify/commit within this desktop instance.
public sealed class JsonUnitOfWorkFactory(string directory) : IUnitOfWorkFactory, IDisposable
{
    private readonly SemaphoreSlim _gate = new(1, 1);
    private readonly string _path = Path.Combine(directory, "workspace.json");

    public async ValueTask<IUnitOfWork> BeginAsync(CancellationToken cancellationToken)
    {
        await _gate.WaitAsync(cancellationToken);
        return new JsonUnitOfWork(_path, _gate);
    }

    public void Dispose() => _gate.Dispose();
}
