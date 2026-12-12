# Writing a Joetpad plugin

A plugin is a small JSON file. The host reads the manifest and provides its commands in **Plugins**. Copy [Writing tools](../examples/writing-tools.joetpad.json) to get started.

1. Choose a unique lowercase ID and a display name. Set `apiVersion` to 1.
2. Add commands with a visible `label` and one of the actions below.
3. Save the file as `my-tools.joetpad.json`. In Joetpad, choose the puzzle button and **Install from file**.
4. Select some text, open Plugins and choose your command. Test it on a draft and check that Ctrl+Z undoes it.
5. Share your JSON file and a short description. To upgrade, remove the old version and install the new one.

| Action | Effect |
| --- | --- |
| `insert` | Inserts the supplied `text` at the caret or replaces the selection |
| `wrap` | Places the selection into the `{{selection}}` marker in `text` |
| `uppercase`, `lowercase` | Changes the selected text |
| `sortLines`, `uniqueLines` | Sorts the selected lines or removes duplicate lines |
| `prompt` | Opens Coods with the supplied `text` as an unsent edit request |

The insert and wrap commands can include `{{date}}` for today's date. Manifests can contain up to 24 commands, 8,000 characters per template and 64 KB per file. IDs start with a lowercase letter and use 2–48 letters, numbers, dots or hyphens. The built-in ID `coods` is reserved.

The host owns file access, the clipboard and connections. Community manifests cannot run scripts, register a network endpoint, read secrets or send a chat. Review any suggested prompt before pressing **Preview edit**. The active document is sent to the selected provider for edits.
