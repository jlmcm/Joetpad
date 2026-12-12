using Joetpad.Application.Models;
using Joetpad.Application.Services;
using Microsoft.AspNetCore.Mvc;

namespace Joetpad.Api.Controllers;

[ApiController]
[Route("api/documents")]
[Produces("application/json")]
public sealed class DocumentsController(IWorkspaceService service) : ControllerBase
{
    [HttpGet]
    public async Task<IReadOnlyList<Document>> List(CancellationToken ct) =>
        (await service.GetAsync(ct)).Documents;

    [HttpGet("{id:guid}")]
    public async Task<Document> Get(Guid id, CancellationToken ct) =>
        (await service.GetAsync(ct)).Documents.SingleOrDefault(tab => tab.Id == id)
            ?? throw new KeyNotFoundException("Tab does not exist.");

    [HttpPut("{id:guid}")]
    public async Task<RevisionResponse> Put(Guid id, [FromQuery] long revision, Document document, CancellationToken ct)
    {
        if (document.Id != id)
            throw new ArgumentException("Document ID must match the URL.");
        var saved = await service.PutDocumentAsync(document, revision, ct);
        return new RevisionResponse(saved.Revision);
    }

    [HttpDelete("{id:guid}")]
    public async Task<RevisionResponse> Delete(Guid id, [FromQuery] long revision, CancellationToken ct)
    {
        var saved = await service.RemoveDocumentAsync(id, revision, ct);
        return new RevisionResponse(saved.Revision);
    }
}
