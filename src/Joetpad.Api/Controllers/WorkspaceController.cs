using Joetpad.Application.Models;
using Joetpad.Application.Services;
using Microsoft.AspNetCore.Mvc;

namespace Joetpad.Api.Controllers;

[ApiController]
[Route("api/workspace")]
[Produces("application/json")]
public sealed class WorkspaceController(IWorkspaceService service) : ControllerBase
{
    [HttpGet]
    public Task<Workspace> Get(CancellationToken ct) => service.GetAsync(ct);

    [HttpPut]
    [ProducesResponseType<RevisionResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<RevisionResponse> Put(Workspace workspace, CancellationToken ct)
    {
        var saved = await service.ReplaceAsync(workspace, ct);
        return new RevisionResponse(saved.Revision);
    }
}

public sealed record RevisionResponse(long Revision);
