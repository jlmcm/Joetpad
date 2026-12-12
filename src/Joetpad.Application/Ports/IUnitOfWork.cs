using Joetpad.Application.Models;

namespace Joetpad.Application.Ports;

public interface IUnitOfWork : IAsyncDisposable
{
    IWorkspaceRepository Workspaces { get; }
    Task CommitAsync(CancellationToken cancellationToken);
}

public interface IWorkspaceRepository
{
    Task<Workspace> ReadAsync(CancellationToken cancellationToken);
    void Stage(Workspace workspace);
}

public interface IUnitOfWorkFactory
{
    ValueTask<IUnitOfWork> BeginAsync(CancellationToken cancellationToken);
}
