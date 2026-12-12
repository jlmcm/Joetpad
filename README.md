# Joetpad

A Windows desktop editor for plain text and Markdown, built with Angular, Electron and an ASP.NET Core REST API.

## Use the editor

- Choose the gear or press **Ctrl+,** to change the theme, font, spell check, word wrap, startup preferences and status bar.

- Tabs open in an editable formatted view. Click the code button on the far right of the toolbar or press **Ctrl+Shift+M** to see the Markdown source. Click the pencil to return. Choose **View → Plain text** for literal text editing.
- Paste a screenshot with **Ctrl+V**, drop a picture into the document, or use **Ctrl+Shift+I**. Pasting a picture switches to formatted editing automatically. Hover over the image and drag the bottom-right handle. Double-click the handle to reset the width.
- Save with **Ctrl+S**. Joetpad embeds inserted pictures and their widths in Markdown using HTML image tags with data URLs. This keeps the document in one file. Other viewers may block embedded images.
- Use **Ctrl+F** to find, **Ctrl+H** to replace, **Ctrl+G** to go to a line and **F5** to insert the time and date.

Joetpad keeps a local recovery session. Save documents to their own files for long-term storage. Rich editing can normalize Markdown syntax. The editor does not fetch remote images.

## Build on Windows x64

Install the .NET 10 SDK, Node.js 22.19 or a compatible newer LTS release, and npm. Run these commands from the repository root in PowerShell. Close a running copy of Joetpad before rebuilding.

```powershell
.\Build.ps1
.\App\Joetpad.exe
```

Double-click **Install.cmd** to copy the solution and app to your Windows desktop and create a shortcut. It builds first if necessary and leaves an existing project or shortcut untouched.

The first build downloads packages. Keep the executable together with the other files in the App folder. The packaged app needs the ASP.NET Core 10 runtime on the target PC.

## Develop in Visual Studio

Open **Joetpad.sln** in Visual Studio 2026. Select **Joetpad.Api** as the startup project to debug the C# API and open Swagger. You can also run the API from the command line.

```powershell
dotnet run --project src/Joetpad.Api
```

The development API listens at [127.0.0.1:5284](http://127.0.0.1:5284/swagger) and uses separate recovery data. Run the following in a second terminal for the browser UI. Native file dialogs and clipboard integration require the desktop build.

```powershell
npm.cmd --prefix src/Joetpad.UI install
npm.cmd --prefix src/Joetpad.UI start
```

## Project structure

| Project | Responsibility |
| --- | --- |
| Joetpad.UI | Angular standalone components, editor commands, UI state, typed HTTP client |
| Joetpad.Desktop | Electron main process, restricted preload bridge, file dialogs and file encoding |
| Joetpad.Api | Controllers, JSON endpoints, error handling and Swagger |
| Joetpad.Application | Document models, validation, workspace service and storage interfaces |
| Joetpad.Infrastructure | JSON repository, serialized unit of work and atomic file replacement |
| Joetpad.Tests | Temporary workspace tests covering commit, rollback, conflicts and recovery |

The packaged desktop starts its own API on a loopback port. **View → Swagger API** opens its API explorer. Changes from Swagger affect the active session. GET and PUT on `/api/workspace` read or replace a session with a revision check. `/api/documents` lists tabs, and `/api/documents/{id}` supports GET, PUT and DELETE.

## Tests

```powershell
dotnet run --project tests/Joetpad.Tests
npm.cmd --prefix src/Joetpad.UI test
npm.cmd --prefix src/Joetpad.Desktop test
```
