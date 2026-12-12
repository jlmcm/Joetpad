using System.Net;
using System.Security.Cryptography;
using System.Text;
using Joetpad.Application.Ports;
using Joetpad.Application.Services;
using Joetpad.Infrastructure.Persistence;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;

var builder = WebApplication.CreateBuilder(args);
var key = Environment.GetEnvironmentVariable("JOETPAD_SESSION");
var desktop = !string.IsNullOrEmpty(key);
var dataPath = Environment.GetEnvironmentVariable("JOETPAD_DATA")
    ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Joetpad", "Development");
builder.WebHost.ConfigureKestrel(options =>
{
    options.Listen(IPAddress.Loopback, desktop ? 0 : 5284);
    options.Limits.MaxRequestBodySize = 256L * 1024 * 1024;
});
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
builder.Services.AddSingleton<IUnitOfWorkFactory>(_ => new JsonUnitOfWorkFactory(dataPath));
builder.Services.AddScoped<IWorkspaceService, WorkspaceService>();
builder.Services.AddProblemDetails();
var app = builder.Build();

app.UseExceptionHandler(error => error.Run(async context =>
{
    var problem = context.Features.Get<IExceptionHandlerFeature>()?.Error;
    var code = problem switch
    {
        ArgumentException => 400,
        KeyNotFoundException => 404,
        RevisionConflictException => 409,
        _ => 500
    };
    var message = code == 500 ? "The recovery file could not be read or written. Your original file is unchanged." : problem?.Message;
    await Results.Problem(statusCode: code, detail: message).ExecuteAsync(context);
}));

// Only this Electron session can reach the packaged server. No CORS or public listener.
app.Use(async (context, next) =>
{
    var request = context.Request;
    var origin = request.Headers.Origin.ToString();
    if (request.Host.Host != "127.0.0.1" ||
        (origin.Length != 0 && origin != "http://" + request.Host) ||
        (desktop && !CryptographicOperations.FixedTimeEquals(
            Encoding.UTF8.GetBytes(request.Headers["X-Joetpad-Session"].ToString()),
            Encoding.UTF8.GetBytes(key!))))
    {
        context.Response.StatusCode = StatusCodes.Status403Forbidden;
    }
    else
    {
        context.Response.Headers["X-Content-Type-Options"] = "nosniff";
        context.Response.Headers.CacheControl = "no-store";
        await next();
    }
});

app.UseSwagger();
app.UseSwaggerUI(options => options.DocumentTitle = "Joetpad REST API");
if (Directory.Exists(app.Environment.WebRootPath))
{
    app.UseDefaultFiles();
    app.UseStaticFiles();
}
app.MapControllers();
app.Lifetime.ApplicationStarted.Register(() => Console.WriteLine($"JOETPAD_READY {app.Urls.Single()}"));
if (desktop)
{
    // Closing the parent pipe also stops the API after an unexpected desktop exit.
    _ = Task.Run(async () =>
    {
        await Console.In.ReadLineAsync();
        app.Lifetime.StopApplication();
    });
}
await app.RunAsync();
