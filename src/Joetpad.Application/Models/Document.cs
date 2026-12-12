namespace Joetpad.Application.Models;

public sealed record Document(
    Guid Id,
    string Name,
    string Markdown,
    string Mode = "write",
    bool Dirty = true,
    string? Path = null,
    string? Fingerprint = null,
    string Encoding = "UTF-8",
    string LineEnding = "CRLF");
