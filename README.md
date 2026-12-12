<p align="center">
  <img src="src/Joetpad.UI/public/joetpad.svg" width="76" height="76" alt="">
</p>
<h1 align="center">Joetpad 01.02.00</h1>
<p align="center">Take notes, paste screenshots, and edit code in one Windows app.</p>
<p align="center">
  <a href="https://github.com/jlmcm/Joetpad/actions/runs/48922660099/artifacts/16594502855"><img src="docs/download-windows.svg" alt="Download Joetpad for Windows" width="274"></a>
  <br>Windows x64 · GitHub sign-in required · <a href="https://github.com/jlmcm/Joetpad/actions/runs/48922660099">Test results</a>
</p>
<p align="center">
  <a href="https://github.com/jlmcm/Joetpad/archive/refs/heads/01.02.00.zip">Source code</a> ·
  <a href="https://github.com/jlmcm/Joetpad/releases/tag/v1.0.8">Original release</a>
</p>

## New in 01.02.00

- File, Edit, View, Save, Find and Settings stay above the tabs. The formatting bar appears over the editor for Markdown notes. Text and code files use the full editor height.
- Notes start at the left edge and wrap to the window. **Page view** on the right of the top bar centers the writing area. Printing uses US Letter paper with one-inch margins.
- The sidebar button beside Save hides or restores the folder tree.

## Move tabs between windows

Drag a tab outside Joetpad and release it to open another window. You can also drag down into the document area when the window is maximized. To bring it back, drag the tab onto the other window's tab row and release at the blue line. Press **Esc** before releasing to cancel. Right-click a file tab for **Move to new window**.

You can move a standalone note, a single file from the sidebar's tab row, or a whole folder with its open files. Unsaved text, images and the current view travel with the tab. Undo history starts over in the receiving window. Drag within the same tab row to reorder tabs without losing undo history.

## Preview HTML

HTML files open in **Code**. Choose **View** to render your current edits, then **Code** to keep editing. **Settings → Open HTML files in** changes the default for future tabs. Both .html and .htm are supported. The in-app preview displays static markup, inline CSS and embedded images. It blocks scripts, external assets and navigation. Use **Open with Windows** to open the saved page in your default browser.

## Open files and inspect raw data

Click an SVG to open it in the default Windows app. To edit the XML instead, right-click the file in the sidebar and choose **View raw data**. On an open tab, the same action shows the current text, including unsaved edits.

For a picture, PDF or another unsupported document, choose **Open in default app**, **View raw data** or **Cancel**. Binary files and files over 64 MiB have a read-only, paged hexadecimal view with printable characters beside each row. Programs, shortcuts, scripts and unrecognized file associations are revealed in File Explorer instead of being launched.

## Install on Windows

Sign in to GitHub and choose **Download for Windows** above. GitHub stores this build until 2027-03-12. After that, use the [Windows builds](https://github.com/jlmcm/Joetpad/actions?query=branch%3A01.02.00) or build the source below. Extract the ZIP and run **Joetpad-Setup.exe** on 64-bit Windows. The unsigned installer includes .NET and offers a Visual Studio solution. Windows may show an unknown publisher warning.

## Open a folder in its own tab

Choose **File → Open folder**, click the folder beside the **+**, or press **Ctrl+Shift+O**. Each folder has a file tree on the left and its own row of open files underneath the main tabs.

- Expand subfolders as needed. Click a file to edit it. If the file is already open, Joetpad takes you to its existing tab.
- Select a standalone file to hide the tree and second row. Select a folder again to return to its last active document.
- Drag a file tab onto the main row or choose **Move to main tabs**. The file keeps its edits and undo history. Its disk location stays the same.
- Closing the last file leaves the folder open. Closing the folder asks about unsaved changes. **Cancel** keeps the group open.

The [01.00.00 branch](https://github.com/jlmcm/Joetpad/tree/01.00.00) holds the original [Windows release](https://github.com/jlmcm/Joetpad/releases/tag/v1.0.8). The [01.01.00 branch](https://github.com/jlmcm/Joetpad/tree/01.01.00) adds folder tabs.

## Write a note

New tabs open in the formatted editor. Type directly into the page, add headings and lists, or paste a screenshot with **Ctrl+V**. Drag the picture’s bottom-right corner to resize it. Double-click the handle to restore the original width. Save as Markdown to keep the picture and its dimensions in one file.

The gear opens **Settings**. Pick Light, Dark, or System, preview a font, switch spell check and word wrap on or off, or choose whether open tabs return at startup.

## Work with code

1. Click **{ }** on the toolbar or press **Ctrl+Alt+C**. You can also select existing text first.
2. Paste the code. The dropdown shows the detected language, or Plain text when the syntax is unclear. Pick a language yourself to override it.
3. Click **Copy** to copy just the code. Press **Shift+Enter** to keep writing below the snippet.

Use **Save As** and type a filename such as `Program.cs`, `server.js`, or `hello.py`. A note containing a single snippet exports the code without Markdown fences. Mixed notes retain their surrounding Markdown. Source files and `.txt` files open as literal text.

**View → Line numbers** toggles the gutter for text files, code files, and Markdown source. It stays hidden in formatted notes. Automatic detection samples the first 8,192 characters. Syntax coloring is limited to 200,000 characters per file or snippet.

| Shortcut | Action |
| --- | --- |
| Ctrl+N / Ctrl+O | New tab / open a file |
| Ctrl+Shift+O | Open a folder in its own tab |
| Ctrl+S / Ctrl+Shift+S | Save / Save As |
| Ctrl+Shift+M | Show Markdown source or return to formatted editing |
| Ctrl+Shift+I | Insert a picture |
| Ctrl+F / Ctrl+H / Ctrl+G | Find / replace / go to line |
| Ctrl+, | Open Settings |

Joetpad keeps recovery data locally. Save documents to their own files for long-term storage. Formatted editing can normalize Markdown syntax. Embedded images may be blocked by other viewers. Joetpad does not load remote images.

## For developers

### Build on Windows x64

Install the .NET 10 SDK, Node.js 22.19 or a compatible newer LTS release, and npm. Run these commands from the repository root in PowerShell. Close a running copy of Joetpad before rebuilding.

```powershell
.\Build.ps1
.\App\Joetpad.exe
```

Double-click **Install.cmd** to copy the solution and app to your Windows desktop and create a shortcut. It builds first if necessary and leaves an existing project or shortcut untouched.

The first build downloads packages. Keep the executable together with the other files in the App folder. This developer build uses the installed ASP.NET Core 10 runtime. The downloadable Windows installer bundles its own runtime.

### Develop in Visual Studio

Open **Joetpad.sln** in Visual Studio 2026. Select **Joetpad.Api** as the startup project to debug the C# API and open Swagger. You can also run the API from the command line.

```powershell
dotnet run --project src/Joetpad.Api
```

The development API listens at [127.0.0.1:5284](http://127.0.0.1:5284/swagger) and uses separate recovery data. Run the following in a second terminal for the browser UI. Native file dialogs and clipboard integration require the desktop build.

```powershell
Set-Location src/Joetpad.UI
npm.cmd ci
npm.cmd start
```

### Project structure

| Project | Responsibility |
| --- | --- |
| Joetpad.UI | Angular standalone components, editor commands, UI state, typed HTTP client |
| Joetpad.Desktop | Electron main process, restricted preload bridge, folder access, file dialogs and file encoding |
| Joetpad.Api | Controllers, JSON endpoints, error handling and Swagger |
| Joetpad.Application | Document models, validation, workspace service and storage interfaces |
| Joetpad.Infrastructure | JSON repository, serialized unit of work and atomic file replacement |
| Joetpad.Tests | Temporary workspace tests covering commit, rollback, conflicts and recovery |

Each editor window has its own local API and recovery file. Detached windows with open tabs return when you restart with session recovery on. **View → Swagger API** opens its API explorer. Changes from Swagger affect the active session. GET and PUT on `/api/workspace` read or replace a session with a revision check. `/api/documents` lists tabs, and `/api/documents/{id}` supports GET, PUT and DELETE.

### Tests

```powershell
dotnet run --project tests/Joetpad.Tests
Push-Location src/Joetpad.UI
npm.cmd test
Pop-Location
Push-Location src/Joetpad.Desktop
npm.cmd test
Pop-Location
```

The [Windows workflow](https://github.com/jlmcm/Joetpad/actions/workflows/windows.yml) builds the projects, runs the automated tests, compiles the installer with Inno Setup, and tests the installed app on a disposable Windows runner. The desktop copy of the solution is a snapshot. To contribute or keep your checkout synced, clone the repository with Git.
